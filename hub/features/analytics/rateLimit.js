'use strict';

const { RateLimiterMongo, RateLimiterMemory } = require('rate-limiter-flexible');

// 20 beacons per minute per IP. Backed by Mongo (collection rate_limits in the
// hub database) when the database is up at first use, otherwise by memory.
function createTrackLimiter(getDb) {
  let limiter = null;
  return function getLimiter() {
    if (!limiter) {
      const db = getDb();
      limiter = db
        ? new RateLimiterMongo({
            storeClient: db,
            dbName: db.databaseName,
            tableName: 'rate_limits',
            keyPrefix: 'analytics_track',
            points: 20,
            duration: 60,
          })
        : new RateLimiterMemory({ keyPrefix: 'analytics_track_mem', points: 20, duration: 60 });
    }
    return limiter;
  };
}

module.exports = { createTrackLimiter };
