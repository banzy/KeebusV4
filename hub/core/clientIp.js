'use strict';

// Deliberately identical to getClientIp in src/middleware/ipFilter.js so the
// move changes nothing: first X-Forwarded-For entry, then X-Real-IP, then the
// socket address. A client can send its own X-Forwarded-For, so this value can
// be spoofed (it matters for the analytics rate limit). Switch to req.ip once
// the "[ipFilter shadow]" log lines show the proxy chain is a single hop.
function clientIp(req) {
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

module.exports = { clientIp };
