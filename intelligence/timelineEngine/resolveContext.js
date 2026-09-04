'use strict';

const { DERIVED_COLLECTIONS } = require('../collections');

async function findPreviousRawReading(db, collectionName, deviceId, timestamp) {
  return db.collection(collectionName).findOne(
    {
      idDevice: deviceId,
      idTime: { $lt: timestamp }
    },
    {
      sort: { idTime: -1, _id: -1 }
    }
  );
}

async function findActiveProductionRun(db, line, timestamp) {
  return db.collection(DERIVED_COLLECTIONS.PRODUCTION_RUNS).findOne(
    {
      line,
      startTime: { $lte: timestamp },
      $or: [
        { endTime: { $exists: false } },
        { endTime: null },
        { endTime: { $gte: timestamp } }
      ]
    },
    {
      sort: { startTime: -1 }
    }
  );
}

module.exports = {
  findPreviousRawReading,
  findActiveProductionRun
};
