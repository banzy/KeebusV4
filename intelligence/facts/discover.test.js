'use strict';
const assert = require('assert');
const { discover } = require('./discover');
const { createFakeDb } = require('./testing/fakeDb');
async function run() {
  const db = createFakeDb();
  for (let day = 1; day <= 4; day++) await db.collection('intel_segments').insertOne({ _id: String(day), line: 'B13', start: new Date(`2026-12-0${day}T00:00:00Z`), end: new Date(`2026-12-0${day + 1}T00:00:00Z`), state: 'RUNNING', units: day === 4 ? 200 : 100 });
  const result = await discover(db, { lines: ['B13'], date: '2026-12-04', timezone: 'UTC' });
  assert.equal(result.results[0].baseline.metrics.recordedUnits.percentChange, 100);
  assert.equal(result.results[0].references.length, 3);
  await assert.rejects(discover(db, { lines: ['unknown'], date: '2026-12-04', timezone: 'UTC' }), /configured lines/);
  await assert.rejects(discover(db, { lines: ['B13'], date: '2026-02-31', timezone: 'UTC' }), /valid date/);
  const empty = await discover(db, { lines: ['B12'], date: '2026-12-04', timezone: 'UTC' });
  assert.equal(empty.results[0].baseline.metrics.recordedUnits.percentChange, null);
}
run().catch(e => { console.error(e); process.exitCode = 1; });
