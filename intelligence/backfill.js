'use strict';

const { DEVICE_METADATA } = require('./deviceMetadata');
const { inspectIntelligenceSchema } = require('./collections');
const { getRawCollectionName } = require('./polling');
const processMachineReading = require('./timelineEngine/processMachineReading');
const updateProductionRun = require('./timelineEngine/updateProductionRun');

const MAX_RANGE_MS = 24 * 60 * 60 * 1000;
const MAX_READINGS = 5000;

function parseBackfillArgs(args) {
  const apply = args.includes('--apply');
  const values = args.filter((arg) => arg !== '--apply');
  if (values.length !== 3 || args.length !== values.length + Number(apply)) {
    throw new Error('Usage: node intelligence/backfill.js LINE FROM_ISO TO_ISO [--apply]');
  }
  const [line, fromValue, toValue] = values;
  if (![fromValue, toValue].every((value) => /(?:Z|[+-]\d\d:\d\d)$/.test(value))) {
    throw new Error('Dates must include a timezone');
  }
  const from = new Date(fromValue);
  const to = new Date(toValue);
  if (!Number.isFinite(from.getTime()) || !Number.isFinite(to.getTime()) || to <= from) {
    throw new Error('FROM_ISO and TO_ISO must define an increasing time range');
  }
  if (to - from > MAX_RANGE_MS) throw new Error('Backfill range must be 24 hours or less');
  const metadata = DEVICE_METADATA.find((item) => item.line === line && item.enabled);
  if (!metadata) throw new Error(`No enabled counter mapping for line ${line}`);
  return { metadata, from, to, apply };
}

async function backfillLine({
  db,
  metadata,
  from,
  to,
  apply = false,
  processReading = processMachineReading,
  updateRun = updateProductionRun
}) {
  if (!db || typeof db.collection !== 'function') throw new TypeError('A MongoDB database handle is required');
  if (!metadata || !metadata.enabled) throw new Error('An enabled line mapping is required');
  if (!(from instanceof Date) || !(to instanceof Date) || !Number.isFinite(from.getTime()) ||
      !Number.isFinite(to.getTime()) || to <= from || to - from > MAX_RANGE_MS) {
    throw new Error('Backfill range must be increasing and 24 hours or less');
  }

  const schema = await inspectIntelligenceSchema(db);
  if (apply && !schema.ready) {
    throw new Error(`Intelligence schema not ready: ${schema.issues.join('; ')}`);
  }
  const rawCollection = getRawCollectionName(metadata.deviceId);
  const readings = await db.collection(rawCollection).find({
    idDevice: metadata.deviceId,
    idTime: { $gte: from, $lt: to }
  }, {
    projection: { _id: 1, idDevice: 1, idTime: 1, reads: 1 },
    sort: { idTime: 1, _id: 1 },
    limit: MAX_READINGS + 1,
    maxTimeMS: 5000
  }).toArray();
  if (readings.length > MAX_READINGS) {
    throw new Error(`More than ${MAX_READINGS} readings; choose a shorter date range`);
  }
  for (let i = 1; i < readings.length; i++) {
    if (new Date(readings[i].idTime).getTime() === new Date(readings[i - 1].idTime).getTime()) {
      throw new Error('Two raw readings share a timestamp; line/time metric keys would collide');
    }
  }

  const summary = {
    applied: apply,
    line: metadata.line,
    deviceId: metadata.deviceId,
    rawCollection,
    from: from.toISOString(),
    to: to.toISOString(),
    readingCount: readings.length,
    schema,
    processed: 0,
    skipped: 0,
    runsUpdated: 0
  };
  if (!apply) return summary;

  const runIds = new Set();
  let previousReading = null;
  for (const reading of readings) {
    const result = await processReading(reading, {
      db,
      line: metadata.line,
      previousReading,
      updateRunMetrics: false
    });
    previousReading = reading;
    if (result && result.status === 'processed') {
      summary.processed += 1;
      for (const metric of result.metrics || (result.metric ? [result.metric] : [])) {
        if (metric.runId) runIds.add(metric.runId);
      }
    } else {
      summary.skipped += 1;
    }
  }
  for (const runId of runIds) {
    await updateRun(db, { runId });
    summary.runsUpdated += 1;
  }
  return summary;
}

async function run() {
  require('dotenv').config({ quiet: true });
  const { MongoClient } = require('mongodb');
  const options = parseBackfillArgs(process.argv.slice(2));
  if (!process.env.MONGO_URI || !process.env.MONGO_DB_NAME) {
    throw new Error('MONGO_URI and MONGO_DB_NAME are required');
  }
  const client = new MongoClient(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 5000,
    retryWrites: false
  });
  try {
    await client.connect();
    const summary = await backfillLine({ db: client.db(process.env.MONGO_DB_NAME), ...options });
    console.log(JSON.stringify(summary, null, 2));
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

module.exports = { parseBackfillArgs, backfillLine };
