const { RateLimiterMongo, RateLimiterMemory } = require('rate-limiter-flexible');
const { getDb } = require('../config/database');

let limiterApiCurrent = null;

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

module.exports = {
  getLimiterApiCurrent,
};
