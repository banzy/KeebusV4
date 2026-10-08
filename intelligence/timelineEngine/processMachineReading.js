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

function getMetadata(deviceId, options) {
  const requested = {
    deviceId,
    line: options.line,
    counterKey: options.counterKey
  };

  if (options.line || options.counterKey) {
    const metadata = options.metadataResolver(requested);
    return metadata ? [metadata] : [];
  }

  return DEVICE_METADATA.filter((metadata) => metadata.deviceId === deviceId);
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
  const mappings = getMetadata(deviceId, {
    ...options,
    metadataResolver
  });
  if (!mappings.length) return { status: 'skipped', qualityFlags: ['UNKNOWN_DEVICE'] };
  const enabledMappings = mappings.filter((metadata) => metadata.enabled);
  if (!enabledMappings.length) return { status: 'skipped', qualityFlags: ['DISABLED_DEVICE'] };

  const timestamp = getTimestamp(rawReading);
  if (!timestamp) return { status: 'skipped', qualityFlags: ['INVALID_TIMESTAMP'] };

  const rawCollectionName = options.rawCollectionName || getRawCollectionName(deviceId);
  const previousReading = Object.prototype.hasOwnProperty.call(options, 'previousReading')
    ? options.previousReading
    : await findPreviousRawReading(options.db, rawCollectionName, deviceId, rawReading, timestamp);
  const currentForCalculation = { ...rawReading, idTime: timestamp };
  const previousForCalculation = previousReading
    ? { ...previousReading, idTime: getTimestamp(previousReading) || previousReading.idTime }
    : null;
  const now = getNow(options.now);
  const results = [];
  for (const metadata of enabledMappings) {
    const speed = calculateSpeedFromReadings({
      previousReading: previousForCalculation,
      currentReading: currentForCalculation,
      counterKey: metadata.counterKey,
      unitMultiplier: options.unitMultiplier
    });
    const activeRun = await findActiveProductionRun(options.db, metadata.line, timestamp);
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
      { deviceId, line: metadata.line, timestamp },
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
    if (activeRun && options.updateRunMetrics !== false) {
      await updateProductionRun(options.db, activeRun, { now });
    }
    results.push({ metric, window, runId: activeRun ? activeRun.runId : null });
  }

  return {
    status: 'processed',
    metric: results[0].metric,
    window: results[0].window,
    runId: results[0].runId,
    metrics: results.map((result) => result.metric),
    windows: results.map((result) => result.window)
  };
}

module.exports = processMachineReading;
