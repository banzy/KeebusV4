'use strict';
const assert = require('assert');
const { answerQuestion } = require('./questions');
const from = '2026-12-03T00:00:00Z', to = '2026-12-03T00:05:00Z';
function dbWith(rows) {
  return { collection: () => ({ find: () => {
    const cursor = { sort: () => cursor, limit: () => cursor, maxTimeMS: () => cursor, toArray: async () => rows };
    return cursor;
  } }) };
}
async function run() {
  const rows = [{ start: new Date(from), end: new Date(to), state: 'RUNNING', units: 200 }];
  const production = await answerQuestion(dbWith(rows), { question: 'production', line: 'B13', from, to });
  assert.match(production.answer, /200 running units/);
  assert.equal(production.evidence.unitsComplete, true);
  const offset = await answerQuestion(dbWith(rows), { question: 'production', line: 'B13',
    from: '2026-12-03T01:00:00+01:00', to: '2026-12-03T01:05:00+01:00' });
  assert.equal(offset.answer, production.answer);
  const unknown = await answerQuestion(dbWith([{ ...rows[0], state: 'UNKNOWN', units: null }]),
    { question: 'production', line: 'B13', from, to });
  assert.equal(unknown.evidence.unitsComplete, false);
  assert.match(unknown.answer, /unknown/);
  const mixed = [
    { start: new Date('2026-12-03T00:00:00Z'), end: new Date('2026-12-03T00:02:00Z'), state: 'RUNNING', units: 80 },
    { start: new Date('2026-12-03T00:02:00Z'), end: new Date('2026-12-03T00:04:00Z'), state: 'STOPPED', units: 0 },
    { start: new Date('2026-12-03T00:04:00Z'), end: new Date(to), state: 'GAP', units: 10 },
  ];
  const overview = await answerQuestion(dbWith(mixed), { question: 'overview', line: 'B13', from, to });
  assert.equal(overview.evidence.states.RUNNING.seconds, 120);
  assert.equal(overview.evidence.states.STOPPED.seconds, 120);
  assert.equal(overview.evidence.states.GAP.units, 10);
  assert.equal(overview.evidence.missingSeconds, 0);
  assert.match(overview.answer, /90 recorded units/);
  const downtime = await answerQuestion(dbWith(mixed), { question: 'downtime', line: 'B13', from, to });
  assert.match(downtime.answer, /2 minutes/);
  const missing = await answerQuestion(dbWith(mixed.slice(0, 1)), { question: 'overview', line: 'B13', from, to });
  assert.equal(missing.evidence.missingSeconds, 180);
  const overlap = await answerQuestion(dbWith([mixed[0], mixed[0]]), { question: 'overview', line: 'B13', from, to });
  assert.match(overlap.answer, /Overlapping facts/);
  assert.doesNotMatch(overlap.answer, /160 recorded units/);
  assert.equal(overlap.evidence.overlapSeconds, 120);
  assert.equal(overlap.evidence.unitsComplete, false);
  const partial = await answerQuestion(dbWith(mixed), { question: 'production', line: 'B13', from: '2026-12-03T00:01:00Z', to });
  assert.equal(partial.evidence.states.RUNNING.seconds, 60);
  assert.equal(partial.evidence.states.RUNNING.units, 0);
  assert.equal(partial.evidence.partialUnits, true);
  const empty = await answerQuestion(dbWith([]), { question: 'downtime', line: 'B13', from, to });
  assert.match(empty.answer, /No production facts/);
  assert.equal(empty.evidence.missingSeconds, 300);
  await assert.rejects(answerQuestion(dbWith([]), { question: 'why', line: 'B13', from, to }), /question must/);
  await assert.rejects(answerQuestion(dbWith([]), { question: 'overview', line: 'bad', from, to }), /Unknown line/);
  await assert.rejects(answerQuestion(dbWith([]), { question: 'overview', line: 'B13', from: '2026-12-03', to }), /timezone/);
  await assert.rejects(answerQuestion(dbWith([]), { question: 'overview', line: 'B13', from, to: '2026-12-04T00:00:01Z' }), /24 hours/);
  await assert.rejects(answerQuestion(dbWith(Array(5001).fill(rows[0])), { question: 'overview', line: 'B13', from, to }), /Too many/);
}
run().catch(error => { console.error(error); process.exitCode = 1; });
