'use strict';

const DERIVED_COLLECTIONS = Object.freeze({
  MACHINE_METRICS: 'machine_metrics',
  PRODUCTION_WINDOWS: 'production_windows',
  PRODUCTION_EVENTS: 'production_events',
  PRODUCTION_RUNS: 'production_runs'
});

const COLLECTION_DEFINITIONS = Object.freeze([
  {
    name: DERIVED_COLLECTIONS.MACHINE_METRICS,
    indexes: [
      {
        key: { deviceId: 1, timestamp: 1 },
        name: 'uniq_machine_metrics_device_timestamp',
        unique: true
      },
      {
        key: { line: 1, timestamp: 1 },
        name: 'machine_metrics_line_timestamp'
      }
    ]
  },
  {
    name: DERIVED_COLLECTIONS.PRODUCTION_WINDOWS,
    indexes: [
      {
        key: { line: 1, deviceId: 1, windowStart: 1, windowSizeSec: 1 },
        name: 'uniq_production_windows_line_device_start_size',
        unique: true
      },
      {
        key: { line: 1, windowStart: 1 },
        name: 'production_windows_line_start'
      }
    ]
  },
  {
    name: DERIVED_COLLECTIONS.PRODUCTION_EVENTS,
    indexes: [
      {
        key: {
          source: 1,
          line: 1,
          eventStart: 1,
          eventEnd: 1,
          reasonSubcategory: 1,
          deviceId: 1
        },
        name: 'uniq_production_events_source_window_reason_device',
        unique: true
      },
      {
        key: { line: 1, eventStart: 1 },
        name: 'production_events_line_start'
      }
    ]
  },
  {
    name: DERIVED_COLLECTIONS.PRODUCTION_RUNS,
    indexes: [
      {
        key: { line: 1, orderRef: 1, startTime: 1 },
        name: 'uniq_production_runs_line_order_start',
        unique: true
      },
      {
        key: { line: 1, startTime: 1 },
        name: 'production_runs_line_start'
      }
    ]
  }
]);

const RECORD_COLLECTIONS = Object.freeze([
  ...COLLECTION_DEFINITIONS.map((definition) => definition.name),
  'intelligence_checkpoints'
]);

async function ensureDerivedCollections(db) {
  if (!db || typeof db.collection !== 'function') {
    throw new TypeError('A MongoDB database handle is required');
  }

  await Promise.all(COLLECTION_DEFINITIONS.map(async (definition) => {
    await db.collection(definition.name).createIndexes(definition.indexes);
  }));

  return COLLECTION_DEFINITIONS.map((definition) => definition.name);
}

async function clearIntelligenceRecords(db) {
  if (!db || typeof db.collection !== 'function') {
    throw new TypeError('A MongoDB database handle is required');
  }

  const results = {};
  await Promise.all(RECORD_COLLECTIONS.map(async (name) => {
    const result = await db.collection(name).deleteMany({});
    results[name] = result.deletedCount || 0;
  }));
  return results;
}

module.exports = {
  DERIVED_COLLECTIONS,
  COLLECTION_DEFINITIONS,
  RECORD_COLLECTIONS,
  clearIntelligenceRecords,
  ensureDerivedCollections
};
