const express = require('express');
const config = require('../config/env');
const { getDb } = require('../config/database');
const {
  getAsync,
  setAsync,
  delAsync,
  delByPattern,
  flushAll,
  isKvAvailable,
  findKeys,
} = require('../config/kvStore');
const { getLimiterApiCurrent } = require('../middleware/rateLimiter');

const router = express.Router();

function checkAdminAuth(req, res, next) {
  const auth = req.headers.authorization;
  if (
    auth !== config.security.apiAuth &&
    (!config.security.apiAuthKey || auth !== config.security.apiAuthKey)
  ) {
    return res.status(401).json({ error: 'unauthorized' });
  }
  next();
}

// POST /admin/reset-rate-limit
router.post('/admin/reset-rate-limit', checkAdminAuth, async (req, res) => {
  const { ip, endpoint, resetAll } = req.body;
  const db = getDb();
  const limiter = getLimiterApiCurrent();

  if (!db) {
    return res.status(503).json({ error: 'Database unavailable' });
  }

  try {
    if (resetAll === true || endpoint === 'all_api_current') {
      const result = await db
        .collection('rate_limits')
        .deleteMany({ key: /^api_current_fail:/ });
      return res.status(200).json({
        success: true,
        message: 'Reset all api_current rate limiters',
        deletedKeys: result.deletedCount,
        endpoint: 'api_current',
      });
    }

    if (!ip) {
      return res.status(400).json({
        error: 'ip parameter required (or use resetAll: true)',
      });
    }

    const rateKey = `api_current_fail:${ip}`;
    try {
      await limiter.delete(ip);
    } catch (e) {}

    const result = await db
      .collection('rate_limits')
      .deleteOne({ key: rateKey });

    return res.status(200).json({
      success: true,
      message: `Rate limit reset for IP: ${ip}`,
      endpoint: 'api_current',
      key: rateKey,
      deleted: result.deletedCount,
    });
  } catch (err) {
    console.error('Error resetting rate limit:', err.message);
    return res.status(500).json({ error: 'failed to reset', message: err.message });
  }
});

// GET /admin/list-blocked
router.get('/admin/list-blocked', checkAdminAuth, async (req, res) => {
  const db = getDb();
  const limiter = getLimiterApiCurrent();

  if (!db) {
    return res.status(503).json({ error: 'Database unavailable' });
  }

  try {
    const docs = await db
      .collection('rate_limits')
      .find({ key: /^api_current_fail:/ })
      .toArray();

    const blockedIPs = [];

    for (const doc of docs) {
      const ip = doc.key.replace('api_current_fail:', '');
      try {
        const data = await limiter.get(ip);
        if (data && data.consumedPoints >= 5) {
          blockedIPs.push({
            ip,
            key: doc.key,
            consumedPoints: data.consumedPoints,
            msBeforeNext: data.msBeforeNext,
            blockedUntil: new Date(Date.now() + data.msBeforeNext).toISOString(),
          });
          continue;
        }
      } catch (e) {}

      // Fallback inspection from document directly
      if (doc.points >= 5) {
        blockedIPs.push({
          ip,
          key: doc.key,
          consumedPoints: doc.points,
          expire: doc.expire,
        });
      }
    }

    return res.status(200).json({
      success: true,
      totalKeys: docs.length,
      blockedIPs,
    });
  } catch (err) {
    console.error('Error listing blocked IPs:', err.message);
    return res.status(500).json({ error: 'failed to list', message: err.message });
  }
});

// POST /admin/reset-redis (retained for backward compatibility, operates on MongoDB KV store)
router.post('/admin/reset-redis', checkAdminAuth, async (req, res) => {
  const { action, pattern } = req.body;

  if (!isKvAvailable()) {
    return res.status(503).json({ error: 'KV store / Database unavailable' });
  }

  try {
    if (action === 'flush_all' || action === 'flush_db') {
      await flushAll();
      return res.status(200).json({ success: true, message: 'All KV store data flushed' });
    } else if (pattern) {
      const deleted = await delByPattern(pattern);
      return res.status(200).json({ success: true, deletedKeys: deleted, pattern });
    }
    return res.status(400).json({ error: 'Specify action (flush_all, flush_db) or pattern' });
  } catch (err) {
    console.error('Error in reset-redis/kv:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

// Alias: POST /admin/reset-kv
router.post('/admin/reset-kv', checkAdminAuth, async (req, res) => {
  const { action, pattern } = req.body;

  if (!isKvAvailable()) {
    return res.status(503).json({ error: 'KV store / Database unavailable' });
  }

  try {
    if (action === 'flush_all' || action === 'flush_db') {
      await flushAll();
      return res.status(200).json({ success: true, message: 'All KV store data flushed' });
    } else if (pattern) {
      const deleted = await delByPattern(pattern);
      return res.status(200).json({ success: true, deletedKeys: deleted, pattern });
    }
    return res.status(400).json({ error: 'Specify action (flush_all, flush_db) or pattern' });
  } catch (err) {
    console.error('Error in reset-kv:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

// POST /setRedisObj & /getRedisObj (MongoDB KV store backed)
router.post('/setRedisObj', async (req, res) => {
  if (req.body.key !== undefined) {
    await setAsync(req.body.key, req.body.obj || {});
  }
  return res.status(200).send(true);
});

router.post('/getRedisObj', async (req, res) => {
  if (req.body.key !== undefined) {
    const val = await getAsync(req.body.key);
    try {
      return res.status(200).send(val ? JSON.parse(val) : {});
    } catch (e) {
      return res.status(200).send(val);
    }
  }
  return res.status(200).send(false);
});

// Modern aliases: /setKvObj & /getKvObj
router.post('/setKvObj', async (req, res) => {
  if (req.body.key !== undefined) {
    await setAsync(req.body.key, req.body.obj || {});
  }
  return res.status(200).send(true);
});

router.post('/getKvObj', async (req, res) => {
  if (req.body.key !== undefined) {
    const val = await getAsync(req.body.key);
    try {
      return res.status(200).send(val ? JSON.parse(val) : {});
    } catch (e) {
      return res.status(200).send(val);
    }
  }
  return res.status(200).send(false);
});

module.exports = router;
