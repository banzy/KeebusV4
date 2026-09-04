'use strict';

const { DERIVED_COLLECTIONS } = require('../collections');
const { findActiveProductionRun } = require('./resolveContext');

function firstDefined(record, keys) {
  return keys.map((key) => record[key]).find((value) => value !== undefined && value !== null);
}

function toDate(value) {
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value : null;
  if (value === undefined || value === null || value === '' || Number(value) === 0) return null;

  const number = Number(value);
  if (Number.isFinite(number)) {
    const milliseconds = Math.abs(number) < 1e12 ? number * 1000 : number;
    const date = new Date(milliseconds);
    return Number.isFinite(date.getTime()) ? date : null;
  }

  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

function getDeviceId(stopRecord) {
  const value = firstDefined(stopRecord, ['deviceId', 'unit']);
  return value === undefined || value === null ? null : String(value);
}

function getNow(nowOption) {
  const value = typeof nowOption === 'function' ? nowOption() : nowOption;
  const now = value ? new Date(value) : new Date();
  return Number.isFinite(now.getTime()) ? now : new Date();
}

async function findContext(db, { line, deviceId, eventStart, eventEnd }) {
  const metricQuery = { line };
  const windowQuery = { line };
  if (deviceId) {
    metricQuery.deviceId = deviceId;
    windowQuery.deviceId = deviceId;
  }

  const beforeQuery = {
    ...metricQuery,
    timestamp: { $lte: eventStart }
  };
  const afterQuery = {
    ...metricQuery,
    timestamp: { $gte: eventEnd || eventStart }
  };
  const windowTime = eventStart;
  const windowFilter = {
    ...windowQuery,
    windowStart: { $lte: windowTime },
    windowEnd: { $gt: windowTime }
  };

  const [before, after, window] = await Promise.all([
    db.collection(DERIVED_COLLECTIONS.MACHINE_METRICS).findOne(beforeQuery, { sort: { timestamp: -1 } }),
    eventEnd
      ? db.collection(DERIVED_COLLECTIONS.MACHINE_METRICS).findOne(afterQuery, { sort: { timestamp: 1 } })
      : null,
    db.collection(DERIVED_COLLECTIONS.PRODUCTION_WINDOWS).findOne(windowFilter, { sort: { windowStart: -1 } })
  ]);

  return {
    contextBefore: before ? {
      timestamp: before.timestamp,
      speedPerMinute: before.speedPerMinute,
      running: before.running
    } : null,
    contextAfter: after ? {
      timestamp: after.timestamp,
      speedPerMinute: after.speedPerMinute,
      running: after.running
    } : null,
    productionWindow: window || null
  };
}

async function updateRunStopMetrics(db, runId, now) {
  if (!runId) return null;

  const events = await db.collection(DERIVED_COLLECTIONS.PRODUCTION_EVENTS)
    .find({ runId })
    .toArray();
  const stopEvents = events.filter((event) => event.type === 'STOP');
  const microStopEvents = events.filter((event) => event.type === 'MICRO_STOP');
  const stoppedMinutes = stopEvents.reduce(
    (sum, event) => sum + (Number(event.durationSeconds) > 0 ? event.durationSeconds / 60 : 0),
    0
  );
  const metrics = {
    stopCount: stopEvents.length,
    microStopCount: microStopEvents.length,
    stoppedMinutes
  };

  await db.collection(DERIVED_COLLECTIONS.PRODUCTION_RUNS).updateOne(
    { runId },
    {
      $set: {
        'metrics.stopCount': metrics.stopCount,
        'metrics.microStopCount': metrics.microStopCount,
        'metrics.stoppedMinutes': metrics.stoppedMinutes,
        updatedAt: now
      }
    }
  );
  return metrics;
}

async function processStopEvent(stopRecord, options = {}) {
  if (!stopRecord || typeof stopRecord !== 'object') {
    throw new TypeError('A tablet stop record is required');
  }
  if (!options.db || typeof options.db.collection !== 'function') {
    throw new TypeError('A MongoDB database handle is required');
  }

  const lineValue = firstDefined(stopRecord, ['line', 'lineId']);
  const line = lineValue === undefined || lineValue === null ? null : String(lineValue);
  const deviceId = getDeviceId(stopRecord);
  const eventStart = toDate(firstDefined(stopRecord, ['eventStart', 'from', 'tmstart', 'startTime']));
  const eventEnd = toDate(firstDefined(stopRecord, ['eventEnd', 'to', 'tmend', 'endTime']));
  if (!line) return { status: 'skipped', qualityFlags: ['UNKNOWN_LINE'] };
  if (!eventStart) return { status: 'skipped', qualityFlags: ['INVALID_EVENT_START'] };
  if (eventEnd && eventEnd < eventStart) {
    return { status: 'skipped', qualityFlags: ['INVALID_EVENT_RANGE'] };
  }

  const activeRun = await findActiveProductionRun(options.db, line, eventStart);
  const context = await findContext(options.db, {
    line,
    deviceId,
    eventStart,
    eventEnd
  });
  const now = getNow(options.now);
  const reasonCategoryValue = firstDefined(stopRecord, ['reasonCategory', 'category', 'motive']);
  const reasonSubcategoryValue = firstDefined(stopRecord, ['reasonSubcategory', 'subcat', 'reason']);
  const reasonCategory = reasonCategoryValue === undefined || reasonCategoryValue === null
    ? null
    : String(reasonCategoryValue);
  const reasonSubcategory = reasonSubcategoryValue === undefined || reasonSubcategoryValue === null
    ? null
    : String(reasonSubcategoryValue);
  const source = String(stopRecord.source || 'tablet');
  const durationSeconds = eventEnd ? (eventEnd.getTime() - eventStart.getTime()) / 1000 : null;
  const event = {
    type: 'STOP',
    source,
    line,
    deviceId,
    station: stopRecord.station || line,
    eventStart,
    eventEnd,
    durationSeconds,
    reasonCategory,
    reasonSubcategory,
    reported: stopRecord.reported === true || stopRecord.kisdd === '1',
    autoGenerated: false,
    runId: activeRun ? activeRun.runId : null,
    productId: activeRun ? activeRun.productId || null : null,
    sourceRawId: stopRecord.sourceRawId || null,
    sourceStopId: stopRecord._id || stopRecord.stopId || null,
    contextBefore: context.contextBefore,
    contextAfter: context.contextAfter,
    productionWindow: context.productionWindow,
    updatedAt: now
  };
  const eventKey = {
    source,
    line,
    eventStart,
    eventEnd,
    reasonSubcategory,
    deviceId
  };

  await options.db.collection(DERIVED_COLLECTIONS.PRODUCTION_EVENTS).updateOne(
    eventKey,
    {
      $set: event,
      $setOnInsert: { createdAt: now }
    },
    { upsert: true }
  );

  const runMetrics = activeRun
    ? await updateRunStopMetrics(options.db, activeRun.runId, now)
    : null;
  return {
    status: 'processed',
    event,
    runMetrics
  };
}

module.exports = processStopEvent;
