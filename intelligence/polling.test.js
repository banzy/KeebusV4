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
  buildRawQuery('110100003', null),
  null
);

const checkpointQuery = buildRawQuery('110100003', {
  lastProcessedObjectId: 'raw-1'
});
assert.deepStrictEqual(checkpointQuery, {
  idDevice: '110100003',
  _id: { $gt: 'raw-1' }
});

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
          findOne: async () => ({ lastProcessedObjectId: 'raw-0' }),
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

  const seeded = [];
  const seedDb = {
    collection(name) {
      if (name === 'intelligence_checkpoints') {
        return {
          findOne: async () => null,
          updateOne: async (filter, update) => seeded.push({ filter, update })
        };
      }
      return {
        findOne: async () => ({
          _id: 'raw-latest',
          idTime: new Date('2026-01-01T00:01:00.000Z')
        })
      };
    }
  };
  const seedStats = await pollOnce({
    db: seedDb,
    deviceIds: ['110100003'],
    processReading: async () => { throw new Error('Seed must not process history'); }
  });
  assert.deepStrictEqual(seedStats, { read: 0, processed: 0, skipped: 0 });
  assert.strictEqual(seeded[0].update.$set.lastProcessedObjectId, 'raw-latest');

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
