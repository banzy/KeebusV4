const { RateLimiterMongo, RateLimiterMemory } = require('rate-limiter-flexible');
const { getDb } = require('../config/database');

let limiterApiCurrent = null;
let limiterAnalyticsTrack = null;

function getLimiterApiCurrent() {
  if (!limiterApiCurrent) {
    const db = getDb();
    if (db) {
      limiterApiCurrent = new RateLimiterMongo({
        storeClient: db,
        dbName: db.databaseName,
        tableName: 'rate_limits',
        keyPrefix: 'api_current_fail',
        points: 5,
        duration: 60 * 60,
        blockDuration: 60 * 60 * 24,
      });
    } else {
      limiterApiCurrent = new RateLimiterMemory({
        keyPrefix: 'api_current_fail_mem',
        points: 5,
        duration: 60 * 60,
        blockDuration: 60 * 60 * 24,
      });
    }
  }
  return limiterApiCurrent;
}

function getLimiterAnalyticsTrack() {
  if (!limiterAnalyticsTrack) {
    const db = getDb();
    if (db) {
      limiterAnalyticsTrack = new RateLimiterMongo({
        storeClient: db,
        dbName: db.databaseName,
        tableName: 'rate_limits',
        keyPrefix: 'analytics_track',
        points: 20,
        duration: 60,
      });
    } else {
      limiterAnalyticsTrack = new RateLimiterMemory({
        keyPrefix: 'analytics_track_mem',
        points: 20,
        duration: 60,
      });
    }
  }
  return limiterAnalyticsTrack;
}

module.exports = {
  getLimiterApiCurrent,
  getLimiterAnalyticsTrack,
};
