'use strict';

const { DERIVED_COLLECTIONS } = require('../collections');
const { findDeviceMetadata, DEVICE_METADATA } = require('../deviceMetadata');
const { calculateSpeedFromReadings } = require('../utils/speedCalculator');
const { findPreviousRawReading, findActiveProductionRun } = require('./resolveContext');
const updateProductionWindow = require('./updateProductionWindow');
const updateProductionRun = require('./updateProductionRun');

function getTimestamp(reading) {
  if (!reading) return null;

  const directValue = reading.idTime || reading.eventTime || reading.timestamp;
  const directTimestamp = new Date(directValue).getTime();
  if (Number.isFinite(directTimestamp)) return new Date(directTimestamp);

  if (reading._id && typeof reading._id.getTimestamp === 'function') {
    const objectIdTimestamp = reading._id.getTimestamp();
    if (objectIdTimestamp instanceof Date && Number.isFinite(objectIdTimestamp.getTime())) {
      return objectIdTimestamp;
    }
  }

  return null;
}

function getDeviceId(rawReading) {
  const value = rawReading && (rawReading.idDevice || rawReading.deviceId);
  return value === undefined || value === null ? null : String(value);
}

function getRawCollectionName(deviceId) {
  return `kvalues_${deviceId.substring(2, 5)}`;
}

function getNow(nowOption) {
  const value = typeof nowOption === 'function' ? nowOption() : nowOption;
  const now = value ? new Date(value) : new Date();
  return Number.isFinite(now.getTime()) ? now : new Date();
}

function getMetadata(rawReading, deviceId, options) {
  const requested = {
    deviceId,
    line: options.line,
    counterKey: options.counterKey
  };

  if (options.line || options.counterKey) return options.metadataResolver(requested);

  return DEVICE_METADATA.find((metadata) => (
    metadata.deviceId === deviceId &&
    metadata.enabled &&
    Array.isArray(rawReading.reads) &&
    rawReading.reads.some((read) => read && read.k === metadata.counterKey)
  )) || findDeviceMetadata({ deviceId });
}

async function processMachineReading(rawReading, options = {}) {
  if (!rawReading || typeof rawReading !== 'object') {
    throw new TypeError('A raw machine reading is required');
  }
  if (!options.db || typeof options.db.collection !== 'function') {
    throw new TypeError('A MongoDB database handle is required');
  }

  const deviceId = getDeviceId(rawReading);
  if (!deviceId) return { status: 'skipped', qualityFlags: ['UNKNOWN_DEVICE'] };

  const metadataResolver = options.metadataResolver || findDeviceMetadata;
  const metadata = getMetadata(rawReading, deviceId, {
    ...options,
    metadataResolver
  });
  if (!metadata) return { status: 'skipped', qualityFlags: ['UNKNOWN_DEVICE'] };
  if (!metadata.enabled) return { status: 'skipped', qualityFlags: ['DISABLED_DEVICE'] };

  const timestamp = getTimestamp(rawReading);
  if (!timestamp) return { status: 'skipped', qualityFlags: ['INVALID_TIMESTAMP'] };

  const rawCollectionName = options.rawCollectionName || getRawCollectionName(deviceId);
  const previousReading = await findPreviousRawReading(options.db, rawCollectionName, deviceId, timestamp);
  const currentForCalculation = { ...rawReading, idTime: timestamp };
  const previousForCalculation = previousReading
    ? { ...previousReading, idTime: getTimestamp(previousReading) || previousReading.idTime }
    : null;
  const speed = calculateSpeedFromReadings({
    previousReading: previousForCalculation,
    currentReading: currentForCalculation,
    counterKey: metadata.counterKey,
    unitMultiplier: options.unitMultiplier
  });
  const activeRun = await findActiveProductionRun(options.db, metadata.line, timestamp);
  const now = getNow(options.now);
  const metric = {
    deviceId,
    line: metadata.line,
    station: metadata.station,
    timestamp,
    counterKey: metadata.counterKey,
    counterValue: speed.counterValue,
    counterDelta: speed.counterDelta,
    secondsDelta: speed.secondsDelta,
    speedPerMinute: speed.speedPerMinute,
    running: speed.running,
    state: speed.speedPerMinute === null ? 'UNKNOWN' : speed.running ? 'RUNNING' : 'STOPPED',
    runId: activeRun ? activeRun.runId : null,
    productId: activeRun ? activeRun.productId || null : null,
    sourceRawId: rawReading._id || null,
    qualityFlags: [...new Set(speed.qualityFlags)],
    updatedAt: now
  };

  await options.db.collection(DERIVED_COLLECTIONS.MACHINE_METRICS).updateOne(
    { deviceId, timestamp },
    {
      $set: metric,
      $setOnInsert: { createdAt: now }
    },
    { upsert: true }
  );

  const window = await updateProductionWindow(options.db, metric, {
    now,
    windowSizeSec: options.windowSizeSec,
    expectedSampleIntervalSec: options.expectedSampleIntervalSec
  });
  if (activeRun) {
    await updateProductionRun(options.db, activeRun, { now });
  }

  return {
    status: 'processed',
    metric,
    window,
    runId: activeRun ? activeRun.runId : null
  };
}

module.exports = processMachineReading;
