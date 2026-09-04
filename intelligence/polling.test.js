'use strict';

const assert = require('assert');
const {
  CHECKPOINT_SOURCE,
  getPollingConfig,
  buildRawQuery,
  pollOnce,
  startIntelligencePolling
} = require('./polling');

assert.deepStrictEqual(getPollingConfig({}), {
  enabled: false,
  mode: 'polling',
  pollIntervalMs: 10000,
  batchSize: 100
});
assert.strictEqual(getPollingConfig({ INTELLIGENCE_ENGINE_ENABLED: 'true' }).enabled, true);
assert.strictEqual(
  buildRawQuery('110100003', null).idDevice,
  '110100003'
);

const firstTimestamp = new Date('2026-01-01T00:00:00.000Z');
const checkpointQuery = buildRawQuery('110100003', {
  lastProcessedTimestamp: firstTimestamp,
  lastProcessedObjectId: 'raw-1'
});
assert.strictEqual(checkpointQuery.$or.length, 2);

async function runChecks() {
  const records = [{
    _id: 'raw-1',
    idDevice: '110100003',
    idTime: new Date('2026-01-01T00:00:20.000Z'),
    reads: [{ k: 'CN1', v: 110 }]
  }];
  const checkpoints = [];
  const calls = [];
  const fakeDb = {
    collection(name) {
      if (name === 'intelligence_checkpoints') {
        return {
          findOne: async () => null,
          updateOne: async (filter, update) => checkpoints.push({ filter, update })
        };
      }
      return {
        find: () => ({
          sort: () => ({
            limit: () => ({ toArray: async () => records })
          })
        })
      };
    }
  };
  const stats = await pollOnce({
    db: fakeDb,
    deviceIds: ['110100003'],
    processReading: async (record) => {
      calls.push(record);
      return { status: 'processed' };
    }
  });
  assert.deepStrictEqual(stats, { read: 1, processed: 1, skipped: 0 });
  assert.strictEqual(calls.length, 1);
  assert.strictEqual(checkpoints.length, 1);
  assert.strictEqual(checkpoints[0].filter.source, CHECKPOINT_SOURCE);

  let intervalCalls = 0;
  const timer = startIntelligencePolling({
    config: { enabled: false, mode: 'polling', pollIntervalMs: 1 },
    setIntervalFn: () => { intervalCalls += 1; },
    clearIntervalFn: () => {}
  });
  assert.strictEqual(timer, null);
  assert.strictEqual(intervalCalls, 0);
  console.log('intelligence polling checks passed');
}

runChecks().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
