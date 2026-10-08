'use strict';

const { DERIVED_COLLECTIONS } = require('../collections');

function finite(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

async function updateProductionRun(db, run, { now = new Date() } = {}) {
  if (!run || !run.runId) return null;

  const metrics = await db.collection(DERIVED_COLLECTIONS.MACHINE_METRICS)
    .find({ runId: run.runId })
    .toArray();
  const timestamps = metrics
    .map((metric) => new Date(metric.timestamp).getTime())
    .filter(Number.isFinite);
  const speeds = metrics.map((metric) => metric.speedPerMinute).filter(finite);
  const earliest = timestamps.reduce((min, value) => Math.min(min, value), Infinity);
  const latest = timestamps.reduce((max, value) => Math.max(max, value), -Infinity);
  const maxSpeed = speeds.reduce((max, value) => Math.max(max, value), -Infinity);
  const runningSeconds = metrics.reduce(
    (sum, metric) => sum + (metric.running && finite(metric.secondsDelta) ? metric.secondsDelta : 0),
    0
  );
  const stoppedSeconds = metrics.reduce(
    (sum, metric) => sum + (!metric.running && finite(metric.secondsDelta) && metric.speedPerMinute !== null
      ? metric.secondsDelta
      : 0),
    0
  );
  const metricsUpdate = {
    elapsedMinutes: timestamps.length ? (latest - earliest) / 60000 : 0,
    runningMinutes: runningSeconds / 60,
    telemetryStoppedMinutes: stoppedSeconds / 60,
    avgSpeed: speeds.length ? speeds.reduce((sum, speed) => sum + speed, 0) / speeds.length : null,
    maxSpeed: speeds.length ? maxSpeed : null,
    productionCount: metrics.reduce(
      (sum, metric) => sum + (finite(metric.counterDelta) ? metric.counterDelta : 0),
      0
    )
  };

  await db.collection(DERIVED_COLLECTIONS.PRODUCTION_RUNS).updateOne(
    { runId: run.runId },
    {
      $set: {
        'metrics.elapsedMinutes': metricsUpdate.elapsedMinutes,
        'metrics.runningMinutes': metricsUpdate.runningMinutes,
        'metrics.telemetryStoppedMinutes': metricsUpdate.telemetryStoppedMinutes,
        'metrics.avgSpeed': metricsUpdate.avgSpeed,
        'metrics.maxSpeed': metricsUpdate.maxSpeed,
        'metrics.productionCount': metricsUpdate.productionCount,
        updatedAt: new Date(now)
      }
    }
  );

  return metricsUpdate;
}

module.exports = updateProductionRun;
