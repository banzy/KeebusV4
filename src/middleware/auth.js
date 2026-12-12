const fs = require('fs');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const intelligenceService = require('../services/intelligenceService');

let cachedJwtKey = null;

function getJwtKey() {
  if (!cachedJwtKey) {
    try {
      if (fs.existsSync(config.security.jwtKeyPath)) {
        cachedJwtKey = fs.readFileSync(config.security.jwtKeyPath, 'utf8');
      } else if (fs.existsSync('./cert/tokenkey.pem')) {
        cachedJwtKey = fs.readFileSync('./cert/tokenkey.pem', 'utf8');
      }
    } catch (err) {
      console.warn('Unable to load JWT key:', err.message);
    }
  }
  return cachedJwtKey || 'default_jwt_secret_dev';
}

function verifyJwtToken(token) {
  return new Promise((resolve) => {
    if (!token) return resolve(false);
    const key = getJwtKey();
    jwt.verify(token, key, { algorithms: ['HS256'] }, (err, user) => {
      if (err) resolve(false);
      else resolve(user);
    });
  });
}

async function isAuthorizedPromise(req) {
  if (req.headers && req.headers.authorization) {
    const token = req.headers.authorization;
    return await verifyJwtToken(token);
  }
  return false;
}

function requireJwtAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: 'unauthorized', message: 'Missing Authorization header' });
  }

  verifyJwtToken(authHeader).then((user) => {
    if (!user) {
      return res.status(401).json({ error: 'unauthorized', message: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
}

function requireApiAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (authHeader !== config.security.apiAuth) {
    return res.status(200).send({ error: 'missing headers' });
  }
  next();
}

function intelligenceRequestAuthorized(req) {
  try {
    const { isAuthorized } = intelligenceService.loadIntelligenceModules().inspection;
    return isAuthorized(req, config.security.apiAuth, config.security.apiAuthKey);
  } catch (err) {
    return false;
  }
}

async function intelligenceMasterRequestAuthorized(req) {
  try {
    const { isMasterUser } = intelligenceService.loadIntelligenceModules().inspection;
    const user = await isAuthorizedPromise(req);
    return isMasterUser(user);
  } catch (err) {
    return false;
  }
}

async function productionQuestionsUser(req) {
  const user = await isAuthorizedPromise(req);
  return user && (user.role === 0 || user.role === '0') ? user : null;
}

module.exports = {
  verifyJwtToken,
  isAuthorizedPromise,
  requireJwtAuth,
  requireApiAuth,
  intelligenceRequestAuthorized,
  intelligenceMasterRequestAuthorized,
  productionQuestionsUser,
};
