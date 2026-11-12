const config = require('../config/env');

function getClientIp(req) {
  let ip =
    (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
    req.headers['x-real-ip'] ||
    req.ip ||
    (req.connection && req.connection.remoteAddress) ||
    '';

  if (ip.includes('::ffff:')) {
    ip = ip.split('::ffff:')[1];
  }
  return ip;
}

function ipFilter(req, res, next) {
  // Public bypass endpoints
  const path = req.path || req.originalUrl || '';
  if (
    path === '/api/current' ||
    path === '/api/analytics/track' ||
    path === '/api/intelligence/status' ||
    path === '/kb' ||
    path.startsWith('/kb/') ||
    path === '/get-ip'
  ) {
    return next();
  }

  const clientIp = getClientIp(req);

  // Shadow check before switching to req.ip: a mismatch means X-Forwarded-For
  // carried extra entries (client-supplied or an extra proxy hop).
  const proxyIp = (req.ip || '').replace(/^::ffff:/, '');
  if (proxyIp !== clientIp) {
    console.log('[ipFilter shadow]', {
      legacyIp: clientIp,
      reqIp: proxyIp,
      xff: req.headers['x-forwarded-for'] || null,
      xRealIp: req.headers['x-real-ip'] || null,
      path: req.originalUrl,
    });
  }
  const { whiteIPs, rangeIp, rangeIpTemp } = config.security;

  const isWhitelisted =
    whiteIPs.includes(clientIp) ||
    (rangeIp && clientIp.startsWith(rangeIp)) ||
    (rangeIpTemp && clientIp.startsWith(rangeIpTemp)) ||
    clientIp === '127.0.0.1' ||
    clientIp === '::1';

  if (isWhitelisted) {
    return next();
  }

  console.log('Blocked IP:', clientIp, '->', req.originalUrl);
  setTimeout(() => {
    res.status(403).send('Access denied.');
  }, 1000);
}

module.exports = {
  ipFilter,
  getClientIp,
};
