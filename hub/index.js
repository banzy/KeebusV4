'use strict';

const express = require('express');
const cors = require('cors');
const { loadConfig } = require('./core/config');
const { createHubDb } = require('./core/db');
const { createAnalytics } = require('./features/analytics');

// The single door between the Keebus server and the hub. server.js calls only
// createHub(): it mounts `router`, calls `init()` once the database is up, and
// nothing else. The hub never imports Keebus code, and features never import
// each other (hub/boundaries.test.js). Each feature is reachable under
// /hub/<feature>; analytics is also kept at its original public URL because
// browser beacons on other websites call it.
//
//   createHub({ getClient, extraCorsOrigins?, env?, overrides? }) -> { router, init, config }
//
// getClient: () => MongoClient | null   (the server's existing connection)
// overrides: test hooks only, e.g. { analytics: { getLimiter } }

function createHub({ getClient, extraCorsOrigins = [], env = process.env, overrides = {} }) {
  const config = loadConfig(env);
  const router = express.Router();

  if (!config.enabled) {
    return { router, init: async () => {}, config };
  }

  const hubDb = createHubDb({ getClient, dbName: config.dbName });
  const analytics = createAnalytics({ getDb: hubDb.get, config, ...overrides.analytics });

  const allowedOrigins = new Set([...extraCorsOrigins, ...analytics.corsOrigins()]);
  // No Origin header (curl, server-to-server) is allowed, like the main API.
  const hubCors = cors({
    origin(origin, callback) {
      callback(null, !origin || allowedOrigins.has(origin));
    },
  });
  const hubJson = express.json({ limit: '100kb' });

  router.get('/hub/health', (req, res) => {
    res.json({ ok: true, db: Boolean(hubDb.get()) });
  });

  for (const base of ['/hub/analytics', '/api/analytics']) {
    router.use(base, hubCors, hubJson, analytics.router);
  }

  // Never throws: a hub problem must not stop the Keebus server from starting.
  async function init() {
    try {
      await analytics.init();
    } catch (err) {
      console.error('Hub init warning:', err.message);
    }
  }

  return { router, init, config };
}

module.exports = { createHub };
