'use strict';

const { DERIVED_COLLECTIONS } = require('../collections');
const { DEVICE_METADATA } = require('../deviceMetadata');

function toDate(value) {
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value : null;
  if (value === undefined || value === null || value === '') return null;

  const number = Number(value);
  if (Number.isFinite(number)) {
    const milliseconds = Math.abs(number) < 1e12 ? number * 1000 : number;
    const date = new Date(milliseconds);
    return Number.isFinite(date.getTime()) ? date : null;
  }

  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

function firstDefined(record, keys) {
  return keys.map((key) => record[key]).find((value) => value !== undefined && value !== null);
}

function numericOrNull(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function resolveLine(orderRecord, deviceId) {
  const explicitLine = firstDefined(orderRecord, ['line', 'lineId']);
  if (explicitLine) return { line: String(explicitLine), ambiguous: false };

  const deviceLines = [...new Set(
    DEVICE_METADATA
      .filter((metadata) => metadata.deviceId === deviceId && metadata.enabled)
      .map((metadata) => metadata.line)
  )];
  return {
    line: deviceLines[0] || null,
    ambiguous: deviceLines.length > 1
  };
}

async function linkExistingData(db, {
  line,
  deviceId,
  startTime,
  endTime,
  runId,
  productId
}) {
  const rangeEnd = endTime || new Date();
  const timeQuery = { $gte: startTime, $lte: rangeEnd };
  const link = { runId, productId: productId || null };
  const metricsQuery = { line, timestamp: timeQuery };
  const windowsQuery = { line, windowStart: timeQuery };
  if (deviceId) {
    metricsQuery.deviceId = deviceId;
    windowsQuery.deviceId = deviceId;
  }

  const [metricsResult, windowsResult] = await Promise.all([
    db.collection(DERIVED_COLLECTIONS.MACHINE_METRICS).updateMany(
      metricsQuery,
      { $set: link }
    ),
    db.collection(DERIVED_COLLECTIONS.PRODUCTION_WINDOWS).updateMany(
      windowsQuery,
      { $set: link }
    )
  ]);

  return {
    machineMetrics: metricsResult.modifiedCount || metricsResult.nModified || 0,
    productionWindows: windowsResult.modifiedCount || windowsResult.nModified || 0
  };
}

async function processSapOrder(orderRecord, options = {}) {
  if (!orderRecord || typeof orderRecord !== 'object') {
    throw new TypeError('A SAP order record is required');
  }
  if (!options.db || typeof options.db.collection !== 'function') {
    throw new TypeError('A MongoDB database handle is required');
  }

  const deviceValue = firstDefined(orderRecord, ['deviceId', 'unit']);
  const deviceId = deviceValue === undefined || deviceValue === null ? null : String(deviceValue);
  const orderRefValue = firstDefined(orderRecord, ['orderRef', 'ref', 'reference']);
  const orderRef = orderRefValue === undefined || orderRefValue === null
    ? null
    : String(orderRefValue);
  const startTime = toDate(firstDefined(orderRecord, ['startTime', 'time_start', 'tstart']));
  const endTime = toDate(firstDefined(orderRecord, ['endTime', 'time_end', 'tend']));
  if (!orderRef) return { status: 'skipped', qualityFlags: ['MISSING_ORDER_REF'] };
  if (!startTime) return { status: 'skipped', qualityFlags: ['INVALID_START_TIME'] };

  const lineInfo = resolveLine(orderRecord, deviceId);
  if (!lineInfo.line) return { status: 'skipped', qualityFlags: ['UNKNOWN_LINE'] };
  if (lineInfo.ambiguous) return { status: 'skipped', qualityFlags: ['AMBIGUOUS_LINE'] };

  const nowValue = typeof options.now === 'function' ? options.now() : options.now;
  const now = toDate(nowValue) || new Date();
  const productIdValue = firstDefined(orderRecord, ['productId', 'product', 'material']);
  const productId = productIdValue === undefined || productIdValue === null
    ? null
    : String(productIdValue);
  const runId = `${lineInfo.line}:${orderRef}:${startTime.getTime()}`;
  const metrics = {
    elapsedMinutes: 0,
    runningMinutes: 0,
    stoppedMinutes: 0,
    telemetryStoppedMinutes: 0,
    stopCount: 0,
    microStopCount: 0,
    avgSpeed: null,
    maxSpeed: null,
    productionCount: 0
  };
  const run = {
    runId,
    line: lineInfo.line,
    orderRef,
    status: firstDefined(orderRecord, ['status']) || 'processing',
    productId,
    productName: firstDefined(orderRecord, ['productName', 'aliasref', 'description']) || null,
    plannedQuantity: numericOrNull(firstDefined(orderRecord, ['plannedQuantity', 'num_items'])),
    producedQuantity: numericOrNull(firstDefined(orderRecord, ['producedQuantity', 'quantityProduced', 'RCN'])),
    itemsPerBox: numericOrNull(firstDefined(orderRecord, ['itemsPerBox', 'items_box'])),
    startTime,
    endTime,
    sourceOrderId: orderRecord._id || null,
    updatedAt: now
  };

  await options.db.collection(DERIVED_COLLECTIONS.PRODUCTION_RUNS).updateOne(
    { line: run.line, orderRef: run.orderRef, startTime: run.startTime },
    {
      $set: run,
      $setOnInsert: {
        metrics,
        losses: {
          downtimeLoss: 0,
          speedLoss: 0,
          totalEstimatedLoss: 0
        },
        createdAt: now
      }
    },
    { upsert: true }
  );

  const linked = await linkExistingData(options.db, {
    line: run.line,
    deviceId,
    startTime,
    endTime,
    runId,
    productId
  });
  return {
    status: 'processed',
    run,
    linked,
    qualityFlags: []
  };
}

module.exports = processSapOrder;
