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
        key: { line: 1, deviceId: 1, timestamp: 1 },
        name: 'uniq_machine_metrics_line_device_timestamp',
        unique: true
      },
      {
        key: { line: 1, timestamp: 1 },
        name: 'machine_metrics_line_timestamp'
      },
      {
        key: { runId: 1 },
        name: 'machine_metrics_run_id'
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
      },
      {
        key: { runId: 1 },
        name: 'production_events_run_id'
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

const LEGACY_METRIC_INDEX = 'uniq_machine_metrics_device_timestamp';
const CHECKPOINT_INDEX = Object.freeze({
  key: { source: 1, deviceId: 1 },
  name: 'uniq_intelligence_checkpoint_source_device',
  unique: true
});

function hasIndex(indexes, expected) {
  return indexes.some((index) => (
    index.name === expected.name &&
    JSON.stringify(index.key) === JSON.stringify(expected.key) &&
    Boolean(index.unique) === Boolean(expected.unique)
  ));
}

async function getIndexes(db, name) {
  try {
    return await db.collection(name).indexes();
  } catch (error) {
    if (error.code === 26 || error.codeName === 'NamespaceNotFound') return [];
    throw error;
  }
}

async function inspectIntelligenceSchema(db) {
  if (!db || typeof db.collection !== 'function') {
    throw new TypeError('A MongoDB database handle is required');
  }
  const issues = [];
  for (const definition of COLLECTION_DEFINITIONS) {
    const indexes = await getIndexes(db, definition.name);
    for (const expected of definition.indexes) {
      if (!hasIndex(indexes, expected)) issues.push(`${definition.name}: missing ${expected.name}`);
    }
    if (definition.name === DERIVED_COLLECTIONS.MACHINE_METRICS &&
        indexes.some((index) => index.name === LEGACY_METRIC_INDEX)) {
      issues.push(`${definition.name}: remove ${LEGACY_METRIC_INDEX}`);
    }
  }
  const checkpointIndexes = await getIndexes(db, 'intelligence_checkpoints');
  if (!hasIndex(checkpointIndexes, CHECKPOINT_INDEX)) {
    issues.push(`intelligence_checkpoints: missing ${CHECKPOINT_INDEX.name}`);
  }
  return { ready: issues.length === 0, issues };
}

async function ensureDerivedCollections(db) {
  if (!db || typeof db.collection !== 'function') {
    throw new TypeError('A MongoDB database handle is required');
  }

  for (const definition of COLLECTION_DEFINITIONS) {
    await db.collection(definition.name).createIndexes(definition.indexes);
  }

  return COLLECTION_DEFINITIONS.map((definition) => definition.name);
}

async function prepareIntelligenceSchema(db) {
  await ensureDerivedCollections(db);
  await db.collection('intelligence_checkpoints').createIndex(
    CHECKPOINT_INDEX.key,
    { name: CHECKPOINT_INDEX.name, unique: true }
  );
  const metricsIndexes = await getIndexes(db, DERIVED_COLLECTIONS.MACHINE_METRICS);
  if (metricsIndexes.some((index) => index.name === LEGACY_METRIC_INDEX)) {
    await db.collection(DERIVED_COLLECTIONS.MACHINE_METRICS).dropIndex(LEGACY_METRIC_INDEX);
  }
  const status = await inspectIntelligenceSchema(db);
  if (!status.ready) throw new Error(`Intelligence schema incomplete: ${status.issues.join('; ')}`);
  return status;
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
  CHECKPOINT_INDEX,
  clearIntelligenceRecords,
  ensureDerivedCollections,
  inspectIntelligenceSchema,
  prepareIntelligenceSchema
};
