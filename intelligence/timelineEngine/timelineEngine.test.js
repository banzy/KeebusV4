'use strict';

const assert = require('assert');
const timelineEngine = require('./');

assert.strictEqual(timelineEngine.DEFAULT_CONFIG.enabled, false);
assert.strictEqual(timelineEngine.getConfig().enabled, false);
assert.strictEqual(timelineEngine.getConfig({ enabled: true }).enabled, true);
assert.strictEqual(timelineEngine.getConfig().pollIntervalMs, 10000);

const previousReading = {
  _id: 'raw-1',
  idDevice: '110100003',
  idTime: new Date('2026-01-01T00:00:00.000Z'),
  reads: [{ k: 'CN1', v: 100 }, { k: 'CN3', v: 200 }]
};
const rawReading = {
  _id: 'raw-2',
  idDevice: '110100003',
  idTime: new Date('2026-01-01T00:00:20.000Z'),
  reads: [{ k: 'CN1', v: 110 }, { k: 'CN3', v: 204 }]
};
const activeRun = {
  runId: 'run-1',
  productId: 'product-1'
};
const storedMetrics = [];
const updates = [];
const fakeDb = {
  collection(name) {
    if (name === 'kvalues_010') {
      return {
        findOne: async () => previousReading
      };
    }
    if (name === 'production_runs') {
      return {
        findOne: async (filter) => filter.line === 'B85' ? activeRun : null,
        updateOne: async (filter, update) => updates.push({ name, filter, update }),
        find: () => ({ toArray: async () => storedMetrics })
      };
    }
    if (name === 'machine_metrics') {
      return {
        updateOne: async (filter, update) => {
          const next = { ...update.$set };
          const index = storedMetrics.findIndex((item) => (
            item.deviceId === filter.deviceId && item.line === filter.line &&
            item.timestamp.getTime() === filter.timestamp.getTime()
          ));
          if (index === -1) storedMetrics.push(next);
          else storedMetrics[index] = next;
          updates.push({ name, filter, update });
        },
        find: (filter) => ({ toArray: async () => storedMetrics.filter((item) => (
          item.deviceId === filter.deviceId && item.line === filter.line &&
          item.timestamp >= filter.timestamp.$gte && item.timestamp < filter.timestamp.$lt
        )) })
      };
    }
    if (name === 'production_windows') {
      return {
        updateOne: async (filter, update) => updates.push({ name, filter, update })
      };
    }
    throw new Error(`Unexpected collection: ${name}`);
  }
};

async function runChecks() {
  const result = await timelineEngine.processMachineReading(rawReading, {
    db: fakeDb,
    now: new Date('2026-01-01T00:01:00.000Z')
  });

  assert.strictEqual(result.status, 'processed');
  assert.strictEqual(result.metric.deviceId, '110100003');
  assert.strictEqual(result.metric.line, 'B85');
  assert.strictEqual(result.metric.counterDelta, 10);
  assert.strictEqual(result.metric.speedPerMinute, 30);
  assert.strictEqual(result.metric.running, true);
  assert.strictEqual(result.metric.runId, 'run-1');
  assert.deepStrictEqual(result.metrics.map((metric) => metric.line), ['B85', 'B31']);
  assert.strictEqual(result.metrics[1].counterKey, 'CN3');
  assert.strictEqual(result.metrics[1].counterDelta, 4);
  assert.strictEqual(result.metrics[1].runId, null);
  assert.strictEqual(result.window.sampleCount, 1);
  assert.strictEqual(result.window.productionCount, 10);
  assert.strictEqual(result.window.avgSpeed, 30);
  assert.strictEqual(result.windows[1].productionCount, 4);
  assert.deepStrictEqual(rawReading.reads, [{ k: 'CN1', v: 110 }, { k: 'CN3', v: 204 }]);

  const secondResult = await timelineEngine.processMachineReading(rawReading, {
    db: fakeDb,
    now: new Date('2026-01-01T00:02:00.000Z')
  });
  assert.strictEqual(secondResult.window.sampleCount, 1);
  assert.strictEqual(secondResult.window.productionCount, 10);
  assert.strictEqual(storedMetrics.length, 2);
  assert.strictEqual(updates.filter((item) => item.name === 'machine_metrics').length, 4);

  const orderUpdates = [];
  const orderDb = {
    collection(name) {
      if (name === 'production_runs') {
        return {
          updateOne: async (filter, update, options) => orderUpdates.push({ name, filter, update, options })
        };
      }
      if (name === 'machine_metrics' || name === 'production_windows') {
        return {
          updateMany: async (filter, update) => {
            orderUpdates.push({ name, filter, update });
            return { modifiedCount: 2 };
          }
        };
      }
      throw new Error(`Unexpected order collection: ${name}`);
    }
  };
  const order = await timelineEngine.processSapOrder({
    _id: 'sap-1',
    unit: '110100003',
    line: 'B85',
    ref: 'ORDER-1',
    status: 'processing',
    time_start: '2026-01-01T00:00:00.000Z',
    time_end: '2026-01-01T01:00:00.000Z',
    aliasref: 'Product 1',
    items_box: 12,
    num_items: 7500
  }, {
    db: orderDb,
    now: new Date('2026-01-01T00:01:00.000Z')
  });
  assert.strictEqual(order.status, 'processed');
  assert.strictEqual(order.run.runId, 'B85:ORDER-1:1767225600000');
  assert.strictEqual(order.run.productName, 'Product 1');
  assert.strictEqual(order.run.plannedQuantity, 7500);
  assert.strictEqual(order.linked.machineMetrics, 2);
  assert.strictEqual(order.linked.productionWindows, 2);
  assert.deepStrictEqual(order.qualityFlags, []);
  assert.strictEqual(orderUpdates[0].options.upsert, true);

  const ambiguousOrder = await timelineEngine.processSapOrder({
    unit: '110100003',
    ref: 'ORDER-2',
    time_start: '2026-01-01T00:00:00.000Z'
  }, { db: orderDb });
  assert.strictEqual(ambiguousOrder.status, 'skipped');
  assert.deepStrictEqual(ambiguousOrder.qualityFlags, ['AMBIGUOUS_LINE']);

  const storedEvents = [];
  const stopUpdates = [];
  const stopDb = {
    collection(name) {
      if (name === 'production_runs') {
        return {
          findOne: async () => activeRun,
          updateOne: async (filter, update) => stopUpdates.push({ name, filter, update })
        };
      }
      if (name === 'machine_metrics') {
        return {
          findOne: async (filter) => filter.timestamp.$lte
            ? { timestamp: new Date('2026-01-01T00:00:35.000Z'), speedPerMinute: 28, running: true }
            : { timestamp: new Date('2026-01-01T00:01:15.000Z'), speedPerMinute: 30, running: true }
        };
      }
      if (name === 'production_windows') {
        return {
          findOne: async () => ({ windowStart: new Date('2026-01-01T00:00:00.000Z'), avgSpeed: 29 })
        };
      }
      if (name === 'production_events') {
        return {
          updateOne: async (filter, update) => {
            const event = { ...update.$set };
            const index = storedEvents.findIndex((item) => (
              item.source === filter.source &&
              item.line === filter.line &&
              item.eventStart.getTime() === filter.eventStart.getTime() &&
              item.eventEnd.getTime() === filter.eventEnd.getTime()
            ));
            if (index === -1) storedEvents.push(event);
            else storedEvents[index] = event;
            stopUpdates.push({ name, filter, update });
          },
          find: () => ({ toArray: async () => storedEvents })
        };
      }
      throw new Error(`Unexpected stop collection: ${name}`);
    }
  };
  const stop = await timelineEngine.processStopEvent({
    _id: 'stop-1',
    line: 'B85',
    unit: '110100003',
    from: '2026-01-01T00:00:40.000Z',
    to: '2026-01-01T00:01:10.000Z',
    category: 'Mechanical',
    subcat: 'Jam',
    reported: true
  }, {
    db: stopDb,
    now: new Date('2026-01-01T00:02:00.000Z')
  });
  assert.strictEqual(stop.status, 'processed');
  assert.strictEqual(stop.event.type, 'STOP');
  assert.strictEqual(stop.event.durationSeconds, 30);
  assert.strictEqual(stop.event.runId, 'run-1');
  assert.strictEqual(stop.event.reasonCategory, 'Mechanical');
  assert.strictEqual(stop.event.reasonSubcategory, 'Jam');
  assert.strictEqual(stop.event.contextBefore.speedPerMinute, 28);
  assert.strictEqual(stop.event.contextAfter.speedPerMinute, 30);
  assert.strictEqual(stop.runMetrics.stopCount, 1);
  assert.strictEqual(stop.runMetrics.stoppedMinutes, 0.5);

  const repeatedStop = await timelineEngine.processStopEvent({
    _id: 'stop-1',
    line: 'B85',
    unit: '110100003',
    from: '2026-01-01T00:00:40.000Z',
    to: '2026-01-01T00:01:10.000Z',
    category: 'Mechanical',
    subcat: 'Jam',
    reported: true
  }, { db: stopDb });
  assert.strictEqual(repeatedStop.runMetrics.stopCount, 1);
  assert.strictEqual(storedEvents.length, 1);

  console.log('timeline engine machine reading checks passed');
}

runChecks().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
