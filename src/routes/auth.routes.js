const express = require('express');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const Cryptr = require('cryptr');
const chalk = require('chalk');
const { RateLimiterMongo, RateLimiterMemory } = require('rate-limiter-flexible');

const config = require('../config/env');
const dbService = require('../services/dbService');
const emailService = require('../services/emailService');
const { getDb } = require('../config/database');
const authorizer = require('../utils/authorizer');
const { isAuthorizedPromise, requireJwtAuth } = require('../middleware/auth');

const router = express.Router();
const cryptr = new Cryptr(config.security.cryptrSecret);
const EXP_HOURS = 8;
const RECORDS_AUTH_COLLECTIONS = new Set(['units', 'widgets']);

function getJwtKey() {
  try {
    if (fs.existsSync(config.security.jwtKeyPath)) {
      return fs.readFileSync(config.security.jwtKeyPath, 'utf8');
    }
  } catch (e) {}
  return 'default_jwt_secret_dev';
}

function getLoginLimiter() {
  const maxConsecutiveFailsByUsername = 100;
  const db = getDb();
  if (db) {
    return new RateLimiterMongo({
      storeClient: db,
      dbName: db.databaseName,
      tableName: 'rate_limits',
      keyPrefix: 'login_fail_consecutive_username',
      points: maxConsecutiveFailsByUsername,
      duration: 60 * 60 * 3,
      blockDuration: 60 * 60,
    });
  }
  return new RateLimiterMemory({
    keyPrefix: 'login_fail_mem',
    points: maxConsecutiveFailsByUsername,
    duration: 60 * 60 * 3,
    blockDuration: 60 * 60,
  });
}

async function checkCredentials(name, password) {
  const rs = await dbService.getRecordsMapProm(
    'users',
    { name, password },
    { gifsped: 0, password: 0 },
    1,
    -1,
  );
  if (rs[0] && rs[0].enabled) {
    const user = rs[0];
    user.auth = true;
    const privateKey = getJwtKey();
    const token = jwt.sign(user, privateKey, {
      algorithm: 'HS256',
      expiresIn: EXP_HOURS * 3600,
    });
    const verified = jwt.verify(token, privateKey, { algorithm: 'HS256' });
    verified.token = token;
    return verified;
  }
  return false;
}

// POST /authlogin
router.post('/authlogin', async (req, res) => {
  const q = req.body;
  let ssl = req.query.ssl === 'true';
  const n = Date.now();
  const clientIp = req.ip ? req.ip.replace('::ffff:', '') : '';

  console.log(chalk.cyan('Call from POST ::: /authlogin'));

  try {
    const records = await dbService.getRecords(
      'users',
      { name: q.name, password: q.password },
      '',
      1,
      -1,
    );
    const user = records[0] || {};
    const sessionData = req.session || {};

    if (user.enabled) {
      sessionData.auth = true;
      sessionData.name = user.name;
      sessionData.comp = user.company;
      sessionData.role = user.role;
      sessionData.image = user.image;
      sessionData.keepalive = user.keepalive;

      const insider =
        authorizer[sessionData.comp] !== undefined &&
        authorizer[sessionData.comp].includes(clientIp);
      sessionData.insider = insider;

      if (ssl) {
        sessionData.ssl = cryptr.encrypt(
          `${user.name}_${user.company}_${user.role}_${n}_${user.keepalive}_${insider}`,
        );
      }
    } else {
      sessionData.auth = false;
    }

    res.status(200).json(sessionData);
  } catch (err) {
    console.error('authlogin error:', err.message);
    res.status(200).json({ auth: false, error: err.message });
  }
});

// GET /ssl
router.get('/ssl', (req, res) => {
  const q = req.query;
  const clientIp = req.ip ? req.ip.replace('::ffff:', '') : '';
  if (q.ssl && q.ssl.length > 2) {
    const insider =
      authorizer[q.ssl] !== undefined && authorizer[q.ssl].includes(clientIp);
    return res.status(200).json({ check: insider });
  }
  return res.status(200).json({ error: true });
});

// POST /authextender
router.post('/authextender', async (req, res) => {
  const data = await isAuthorizedPromise(req);
  if (data) {
    const privateKey = getJwtKey();
    const token = jwt.sign(data, privateKey, {
      algorithm: 'HS256',
      expiresIn: 3600,
    });
    const verified = jwt.verify(token, privateKey, { algorithm: 'HS256' });
    verified.token = token;
    return res.json(verified);
  }
  return res.send(false);
});

// POST /log
router.post('/log', async (req, res) => {
  const limiter = getLoginLimiter();
  const username = req.body.name;
  const clientIp = req.headers['x-real-ip'] || req.ip || 'unknown';

  try {
    const rlRes = await limiter.get(username);
    if (rlRes !== null && rlRes.consumedPoints > 100) {
      const retrySecs = Math.round(rlRes.msBeforeNext / 1000) || 1;
      res.set('Retry-After', String(retrySecs));
      return res.status(429).send('Too Many Requests');
    }

    const credentials = await checkCredentials(username, req.body.password);
    if (!credentials) {
      try {
        await limiter.consume(username);
        return res.status(200).send(false);
      } catch (rlRejected) {
        await dbService.insertRecord('excesslogin', {
          IP: clientIp,
          date: new Date().toISOString(),
          username,
          password: req.body.password,
        });

        await emailService.sendEmail({
          to: 'info@keebus.com',
          subject: 'Keebus alert - excess login attempts!',
          text: `IP: ${clientIp} - USER: ${username} - DATE: ${new Date().toISOString()}`,
        });

        const retrySecs = Math.round((rlRejected.msBeforeNext || 1000) / 1000);
        res.set('Retry-After', String(retrySecs));
        return res.status(429).send('Too Many Requests');
      }
    }

    if (rlRes !== null && rlRes.consumedPoints > 0) {
      await limiter.delete(username);
    }
    return res.json(credentials);
  } catch (err) {
    console.error('/log error:', err.message);
    return res.status(500).json({ error: true, message: err.message });
  }
});

// POST /recordsAuth
// Compatibility read endpoint used by the existing dashboard and login flow.
// It intentionally permits only the two collections the browser uses and
// requires the same JWT that /log issues.
router.post('/recordsAuth', requireJwtAuth, async (req, res) => {
  const q = req.body || {};
  if (!RECORDS_AUTH_COLLECTIONS.has(q.collection)) {
    return res.status(400).json({ error: 'collection not allowed' });
  }

  const query = q.query && typeof q.query === 'object' ? q.query : {};
  const projection =
    q.projection && typeof q.projection === 'object' ? q.projection : {};
  const sort = q.sort && typeof q.sort === 'object' ? q.sort : { _id: -1 };
  const requestedLimit = Number.parseInt(q.limit, 10);
  const limit = Number.isFinite(requestedLimit)
    ? Math.min(Math.max(requestedLimit, 0), 10000)
    : 0;

  try {
    const records = await dbService.getRecordsMap(
      q.collection,
      query,
      projection,
      limit,
      sort,
    );
    return res.status(200).json(records);
  } catch (err) {
    console.error('recordsAuth error:', err.message);
    return res.status(500).json({ error: 'failed to read records' });
  }
});

module.exports = router;
