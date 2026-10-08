'use strict';

const { DEVICE_METADATA } = require('./deviceMetadata');
const { getRawCollectionName } = require('./polling');
const { calculateSpeedFromReadings } = require('./utils/speedCalculator');
const { parseArgs } = require('./downtimeReport');

const MAX_SAMPLES = 5000;

function auditReadings(readings, metadata, { from, to }) {
  let increasedSeconds = 0;
  let unchangedSeconds = 0;
  let counterIncrease = 0;
  let usableIntervals = 0;
  const qualityFlags = {};

  for (let i = 1; i < readings.length; i++) {
    const result = calculateSpeedFromReadings({
      previousReading: readings[i - 1],
      currentReading: readings[i],
      counterKey: metadata.counterKey
    });
    for (const flag of result.qualityFlags) {
      qualityFlags[flag] = (qualityFlags[flag] || 0) + 1;
    }
    if (result.qualityFlags.length || result.secondsDelta === null || result.counterDelta === null) {
      continue;
    }
    usableIntervals += 1;
    counterIncrease += result.counterDelta;
    if (result.counterDelta > 0) increasedSeconds += result.secondsDelta;
    else unchangedSeconds += result.secondsDelta;
  }

  const round = (value) => Math.round(value * 1000) / 1000;
  return {
    line: metadata.line,
    deviceId: metadata.deviceId,
    counterKey: metadata.counterKey,
    from: from.toISOString(),
    to: to.toISOString(),
    sampleCount: readings.length,
    firstSample: readings[0] ? readings[0].idTime : null,
    lastSample: readings.length ? readings[readings.length - 1].idTime : null,
    usableIntervals,
    increasedSeconds: round(increasedSeconds),
    unchangedSeconds: round(unchangedSeconds),
    unknownSeconds: round((to - from) / 1000 - increasedSeconds - unchangedSeconds),
    observedCounterIncrease: counterIncrease,
    qualityFlags
  };
}

async function run() {
  require('dotenv').config({ quiet: true });
  const { MongoClient } = require('mongodb');
  const { line, from, to } = parseArgs(process.argv.slice(2), 'intelligence/counterAudit.js');
  if (to - from > 86400000) throw new Error('Counter audit range must be 24 hours or less');
  const metadata = DEVICE_METADATA.find((item) => item.line === line && item.enabled);
  if (!metadata) throw new Error(`No enabled counter mapping for line ${line}`);
  if (!process.env.MONGO_URI || !process.env.MONGO_DB_NAME) {
    throw new Error('MONGO_URI and MONGO_DB_NAME are required');
  }

  const client = new MongoClient(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  try {
    await client.connect();
    const readings = await client.db(process.env.MONGO_DB_NAME)
      .collection(getRawCollectionName(metadata.deviceId))
      .find({
        idDevice: metadata.deviceId,
        idTime: { $gte: from, $lt: to }
      }, {
        projection: { _id: 1, idTime: 1, reads: 1 },
        sort: { idTime: 1, _id: 1 },
        limit: MAX_SAMPLES + 1,
        maxTimeMS: 5000
      })
      .toArray();
    if (readings.length > MAX_SAMPLES) {
      throw new Error(`More than ${MAX_SAMPLES} readings; choose a shorter date range`);
    }
    console.log(JSON.stringify(auditReadings(readings, metadata, { from, to }), null, 2));
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  run().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { auditReadings };
