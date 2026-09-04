'use strict';

const { DERIVED_COLLECTIONS } = require('../collections');

function finite(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

async function updateProductionWindow(db, metric, {
  now = new Date(),
  windowSizeSec = 60,
  expectedSampleIntervalSec = 20
} = {}) {
  const sizeSec = Number(windowSizeSec) > 0 ? Number(windowSizeSec) : 60;
  const timestampMs = new Date(metric.timestamp).getTime();
  const windowStartMs = Math.floor(timestampMs / (sizeSec * 1000)) * sizeSec * 1000;
  const windowStart = new Date(windowStartMs);
  const windowEnd = new Date(windowStartMs + sizeSec * 1000);
  const metrics = await db.collection(DERIVED_COLLECTIONS.MACHINE_METRICS)
    .find({
      deviceId: metric.deviceId,
      line: metric.line,
      timestamp: { $gte: windowStart, $lt: windowEnd }
    })
    .toArray();

  const speeds = metrics
    .map((item) => item.speedPerMinute)
    .filter(finite);
  const qualityFlags = [...new Set(metrics.flatMap((item) => (
    Array.isArray(item.qualityFlags) ? item.qualityFlags : []
  )))];
  const productionCount = metrics.reduce(
    (sum, item) => sum + (finite(item.counterDelta) ? item.counterDelta : 0),
    0
  );
  const runningSeconds = metrics.reduce(
    (sum, item) => sum + (item.running && finite(item.secondsDelta) ? item.secondsDelta : 0),
    0
  );
  const stoppedSeconds = metrics.reduce(
    (sum, item) => sum + (!item.running && finite(item.secondsDelta) && item.speedPerMinute !== null
      ? item.secondsDelta
      : 0),
    0
  );
  const expectedInterval = Number(expectedSampleIntervalSec) > 0
    ? Number(expectedSampleIntervalSec)
    : 20;
  const window = {
    line: metric.line,
    deviceId: metric.deviceId,
    station: metric.station,
    windowStart,
    windowEnd,
    windowSizeSec: sizeSec,
    runId: metric.runId || null,
    productId: metric.productId || null,
    productionCount,
    avgSpeed: speeds.length ? speeds.reduce((sum, speed) => sum + speed, 0) / speeds.length : null,
    minSpeed: speeds.length ? Math.min(...speeds) : null,
    maxSpeed: speeds.length ? Math.max(...speeds) : null,
    runningSeconds,
    stoppedSeconds,
    sampleCount: metrics.length,
    expectedSampleCount: Math.ceil(sizeSec / expectedInterval),
    qualityFlags,
    updatedAt: new Date(now)
  };

  await db.collection(DERIVED_COLLECTIONS.PRODUCTION_WINDOWS).updateOne(
    {
      line: metric.line,
      deviceId: metric.deviceId,
      windowStart,
      windowSizeSec: sizeSec
    },
    {
      $set: window,
      $setOnInsert: { createdAt: new Date(now) }
    },
    { upsert: true }
  );

  return window;
}

module.exports = updateProductionWindow;
