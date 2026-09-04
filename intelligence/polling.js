'use strict';

const { DEVICE_METADATA } = require('./deviceMetadata');
const { ensureDerivedCollections } = require('./collections');
const processMachineReading = require('./timelineEngine/processMachineReading');

const CHECKPOINT_SOURCE = 'kvalues__';
const CHECKPOINT_COLLECTION = 'intelligence_checkpoints';

function positiveInteger(value, fallback) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : fallback;
}

function getPollingConfig(env = process.env) {
  return {
    enabled: env.INTELLIGENCE_ENGINE_ENABLED === 'true',
    mode: env.INTELLIGENCE_ENGINE_MODE || 'polling',
    pollIntervalMs: positiveInteger(env.INTELLIGENCE_POLL_INTERVAL_MS, 10000),
    batchSize: positiveInteger(env.INTELLIGENCE_POLL_BATCH_SIZE, 100)
  };
}

function getRawCollectionName(deviceId) {
  return `kvalues_${deviceId.substring(2, 5)}`;
}

function getDeviceIds(deviceIds) {
  if (Array.isArray(deviceIds) && deviceIds.length) {
    return [...new Set(deviceIds.map(String))];
  }
  return [...new Set(DEVICE_METADATA.filter((item) => item.enabled).map((item) => item.deviceId))];
}

function buildRawQuery(deviceId, checkpoint) {
  const query = { idDevice: deviceId };
  if (!checkpoint || !checkpoint.lastProcessedTimestamp) return query;

  const timestamp = new Date(checkpoint.lastProcessedTimestamp);
  if (!Number.isFinite(timestamp.getTime())) return query;
  query.$or = [{ idTime: { $gt: timestamp } }];
  if (checkpoint.lastProcessedObjectId) {
    query.$or.push({ idTime: timestamp, _id: { $gt: checkpoint.lastProcessedObjectId } });
  }
  return query;
}

function getRecordTimestamp(record) {
  const value = record && (record.idTime || record.eventTime || record.timestamp);
  const timestamp = new Date(value);
  return Number.isFinite(timestamp.getTime()) ? timestamp : null;
}

async function saveCheckpoint(db, deviceId, record, now = new Date()) {
  const timestamp = getRecordTimestamp(record);
  if (!timestamp) return false;

  await db.collection(CHECKPOINT_COLLECTION).updateOne(
    { source: CHECKPOINT_SOURCE, deviceId },
    {
      $set: {
        lastProcessedTimestamp: timestamp,
        lastProcessedObjectId: record._id || null,
        updatedAt: now
      },
      $setOnInsert: { createdAt: now }
    },
    { upsert: true }
  );
  return true;
}

async function pollOnce({
  db,
  deviceIds,
  batchSize = 100,
  processReading = processMachineReading,
  now = () => new Date(),
  rawCollectionName = getRawCollectionName
} = {}) {
  if (!db || typeof db.collection !== 'function') {
    throw new TypeError('A MongoDB database handle is required');
  }

  const stats = { read: 0, processed: 0, skipped: 0 };
  for (const deviceId of getDeviceIds(deviceIds)) {
    const checkpoint = await db.collection(CHECKPOINT_COLLECTION)
      .findOne({ source: CHECKPOINT_SOURCE, deviceId });
    const records = await db.collection(rawCollectionName(deviceId))
      .find(buildRawQuery(deviceId, checkpoint))
      .sort({ idTime: 1, _id: 1 })
      .limit(positiveInteger(batchSize, 100))
      .toArray();

    for (const record of records) {
      stats.read += 1;
      const result = await processReading(record, { db });
      if (result && result.status === 'skipped') stats.skipped += 1;
      else stats.processed += 1;
      await saveCheckpoint(db, deviceId, record, typeof now === 'function' ? now() : now);
    }
  }
  return stats;
}

function startIntelligencePolling({
  db,
  config = getPollingConfig(),
  logger = console,
  setIntervalFn = setInterval,
  clearIntervalFn = clearInterval,
  processReading = processMachineReading,
  deviceIds
} = {}) {
  if (!config.enabled || config.mode !== 'polling') return null;

  let running = false;
  const run = async () => {
    if (running) return { read: 0, processed: 0, skipped: 0, busy: true };
    running = true;
    try {
      return await pollOnce({
        db,
        deviceIds,
        batchSize: config.batchSize,
        processReading
      });
    } finally {
      running = false;
    }
  };
  const safeRun = () => run().catch((error) => {
    if (logger && typeof logger.error === 'function') {
      logger.error('Intelligence polling failed:', error);
    }
    return null;
  });

  const timer = setIntervalFn(safeRun, config.pollIntervalMs);
  if (timer && typeof timer.unref === 'function') timer.unref();
  safeRun();

  return {
    stop() {
      clearIntervalFn(timer);
    },
    run
  };
}

async function initializeIntelligencePolling(options = {}) {
  const config = options.config || getPollingConfig(options.env);
  if (!config.enabled || config.mode !== 'polling') return null;
  await ensureDerivedCollections(options.db);
  return startIntelligencePolling({ ...options, config });
}

module.exports = {
  CHECKPOINT_SOURCE,
  CHECKPOINT_COLLECTION,
  getPollingConfig,
  getRawCollectionName,
  buildRawQuery,
  pollOnce,
  startIntelligencePolling,
  initializeIntelligencePolling
};
