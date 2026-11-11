'use strict';

// The fact layer writes only these collections. Document ids are deterministic
// strings, so replays and retries upsert the same rows.
const FACT_COLLECTIONS = Object.freeze({
  SEGMENTS: 'intel_segments',
  STOPS: 'intel_stops',
  STOP_REPORTS: 'intel_stop_reports',
  ORDER_RUNS: 'intel_order_runs',
  STOP_CODES: 'intel_stop_codes',
  CHECKPOINTS: 'intel_checkpoints'
});

const FACT_INDEXES = Object.freeze({
  [FACT_COLLECTIONS.SEGMENTS]: [
    { key: { line: 1, start: 1 }, name: 'intel_segments_line_start' },
    { key: { line: 1, slot: 1 }, name: 'intel_segments_line_slot' }
  ],
  [FACT_COLLECTIONS.STOPS]: [
    { key: { line: 1, start: 1 }, name: 'intel_stops_line_start' },
    { key: { line: 1, end: 1 }, name: 'intel_stops_line_end' }
  ],
  [FACT_COLLECTIONS.STOP_REPORTS]: [
    { key: { line: 1, start: 1 }, name: 'intel_stop_reports_line_start' },
    { key: { line: 1, end: 1 }, name: 'intel_stop_reports_line_end' }
  ],
  [FACT_COLLECTIONS.ORDER_RUNS]: [
    { key: { line: 1, lastSeen: -1 }, name: 'intel_order_runs_line_last_seen' }
  ],
  [FACT_COLLECTIONS.STOP_CODES]: [
    { key: { line: 1, code: 1 }, name: 'intel_stop_codes_line_code' }
  ]
});

function isFactCollection(name) {
  return Object.values(FACT_COLLECTIONS).includes(name);
}

async function ensureFactSchema(db) {
  if (!db || typeof db.collection !== 'function') {
    throw new TypeError('A MongoDB database handle is required');
  }
  for (const [name, indexes] of Object.entries(FACT_INDEXES)) {
    await db.collection(name).createIndexes(indexes);
  }
  return Object.keys(FACT_INDEXES);
}

// Deletes fact rows only. Refuses any name outside FACT_COLLECTIONS.
async function clearFacts(db, names = Object.values(FACT_COLLECTIONS)) {
  const results = {};
  for (const name of names) {
    if (!isFactCollection(name)) throw new Error(`Refusing to clear ${name}`);
    const result = await db.collection(name).deleteMany({});
    results[name] = result.deletedCount || 0;
  }
  return results;
}

module.exports = {
  FACT_COLLECTIONS,
  FACT_INDEXES,
  isFactCollection,
  ensureFactSchema,
  clearFacts
};
