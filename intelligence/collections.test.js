'use strict';

const assert = require('assert');
const {
  DERIVED_COLLECTIONS,
  COLLECTION_DEFINITIONS,
  RECORD_COLLECTIONS,
  clearIntelligenceRecords,
  ensureDerivedCollections
} = require('./collections');

assert.deepStrictEqual(Object.values(DERIVED_COLLECTIONS), [
  'machine_metrics',
  'production_windows',
  'production_events',
  'production_runs'
]);
assert.strictEqual(COLLECTION_DEFINITIONS.length, 4);
assert.deepStrictEqual(RECORD_COLLECTIONS, [
  'machine_metrics',
  'production_windows',
  'production_events',
  'production_runs',
  'intelligence_checkpoints'
]);

for (const definition of COLLECTION_DEFINITIONS) {
  assert.ok(definition.indexes.some((index) => index.unique === true));
}

const created = [];
const cleared = [];
const fakeDb = {
  collection(name) {
    return {
      createIndexes(indexes) {
        created.push({ name, indexes });
        return Promise.resolve();
      }
    };
  }
};

ensureDerivedCollections(fakeDb).then((names) => {
  assert.deepStrictEqual(names, Object.values(DERIVED_COLLECTIONS));
  assert.strictEqual(created.length, 4);
  return clearIntelligenceRecords({
    collection(name) {
      return {
        deleteMany(filter) {
          cleared.push({ name, filter });
          return Promise.resolve({ deletedCount: name.length });
        }
      };
    }
  });
}).then((results) => {
  assert.strictEqual(cleared.length, RECORD_COLLECTIONS.length);
  assert.deepStrictEqual(cleared.map((item) => item.filter), RECORD_COLLECTIONS.map(() => ({})));
  assert.strictEqual(results.intelligence_checkpoints, 'intelligence_checkpoints'.length);
  console.log('collection definitions checks passed');
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
