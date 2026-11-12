'use strict';

// All hub settings in one place. The hub reads the environment directly and
// never imports Keebus code (src/, intelligence/); see hub/boundaries.test.js.
// Variable names for analytics are unchanged so existing .env files keep working.

require('dotenv').config({ quiet: true });

const list = (value, fallback = []) =>
  value
    ? String(value).split(',').map((s) => s.trim()).filter(Boolean)
    : fallback;

const positiveInt = (value) => {
  const n = parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
};

function loadConfig(env = process.env) {
  return {
    // Kill switch: HUB_ENABLED=false mounts nothing and starts nothing.
    enabled: String(env.HUB_ENABLED === undefined ? 'true' : env.HUB_ENABLED).toLowerCase() !== 'false',
    // The hub database lives on the same MongoDB server as the Keebus one.
    dbName: env.HUB_DB_NAME || 'hub',
    apiAuth: env.API_AUTH || '0',
    analytics: {
      secret: env.ANALYTICS_SECRET || '',
      allowedSites: list(env.ANALYTICS_ALLOWED_SITES, ['mysite']),
      // Days to keep individual visit/download events (they hold visitor IPs).
      // Unset = keep forever. The per-site counters are never expired.
      retentionDays: positiveInt(env.ANALYTICS_RETENTION_DAYS),
    },
  };
}

module.exports = { loadConfig };
