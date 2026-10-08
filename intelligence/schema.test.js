'use strict';

const assert = require('assert');
const {
  inspectIntelligenceSchema,
  prepareIntelligenceSchema
} = require('./collections');

const indexes = new Map([[
  'machine_metrics',
  [{ name: 'uniq_machine_metrics_device_timestamp', key: { deviceId: 1, timestamp: 1 }, unique: true }]
]]);
const fakeDb = {
  collection(name) {
    return {
      async indexes() { return indexes.get(name) || []; },
      async createIndexes(definitions) {
        indexes.set(name, [...(indexes.get(name) || []), ...definitions]);
      },
      async createIndex(key, options) {
        indexes.set(name, [...(indexes.get(name) || []), { key, ...options }]);
      },
      async dropIndex(indexName) {
        assert.strictEqual(indexName, 'uniq_machine_metrics_device_timestamp');
        assert.ok((indexes.get(name) || []).some((index) => (
          index.name === 'uniq_machine_metrics_line_device_timestamp'
        )));
        indexes.set(name, indexes.get(name).filter((index) => index.name !== indexName));
      }
    };
  }
};

async function runChecks() {
  const before = await inspectIntelligenceSchema(fakeDb);
  assert.strictEqual(before.ready, false);
  assert.ok(before.issues.some((issue) => issue.includes('remove uniq_machine_metrics_device_timestamp')));
  const after = await prepareIntelligenceSchema(fakeDb);
  assert.strictEqual(after.ready, true);
  assert.strictEqual((await inspectIntelligenceSchema(fakeDb)).issues.length, 0);
  console.log('intelligence schema checks passed');
}

runChecks().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
