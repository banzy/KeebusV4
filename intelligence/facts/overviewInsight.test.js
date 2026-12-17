'use strict';
const assert = require('assert');
const { overviewInsight } = require('./overviewInsight');
const { createFakeDb } = require('./testing/fakeDb');
async function run() {
  const db = createFakeDb();
  for (let d = 1; d <= 4; d++) await db.collection('intel_segments').insertOne({ _id: String(d), line: 'B13', start: new Date(`2026-12-0${d}T00:00:00Z`), end: new Date(`2026-12-0${d + 1}T00:00:00Z`), state: 'RUNNING', units: d === 4 ? 200 : 100 });
  const cfg = { enabled: true, apiKey: 'fixture', model: 'fixture' };
  const input = { line: 'B13', date: '2026-12-04', timezone: 'UTC' };
  let sent;
  const factory = () => ({ generate: async request => { sent = JSON.parse(request.input); return { text: '{"metric":"recordedUnits"}' }; } });
  const result = await overviewInsight(db, input, cfg, async () => null, factory);
  assert.equal(result.status, 'ready'); assert.equal(result.comparison.percentChange, 100);
  assert(!JSON.stringify(sent).includes('operationalContext'));
  assert.equal((await overviewInsight(db, input, cfg, async () => 'false', factory)).status, 'disabled');
  assert.equal((await overviewInsight(db, { ...input, line: 'B12' }, cfg, async () => null, factory)).status, 'insufficient');
  assert.equal((await overviewInsight(db, input, cfg, async () => null, () => ({ generate: async () => ({ text: '{"metric":"invented"}' }) }))).status, 'unavailable');
  assert.equal((await overviewInsight(db, input, cfg, async () => null, () => ({ generate: async () => { throw Error('private'); } }))).status, 'unavailable');
}
run().catch(e => { console.error(e); process.exitCode = 1; });
