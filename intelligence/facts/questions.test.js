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
  const empty = await answerQuestion(dbWith([]), { question: 'downtime', line: 'B13', from, to });
  assert.match(empty.answer, /No production facts/);
  assert.equal(empty.evidence.missingSeconds, 300);
  await assert.rejects(answerQuestion(dbWith([]), { question: 'why', line: 'B13', from, to }), /question must/);
  await assert.rejects(answerQuestion(dbWith([]), { question: 'overview', line: 'bad', from, to }), /Unknown line/);
  await assert.rejects(answerQuestion(dbWith([]), { question: 'overview', line: 'B13', from: '2026-12-03', to }), /timezone/);
  await assert.rejects(answerQuestion(dbWith(Array(5001).fill(rows[0])), { question: 'overview', line: 'B13', from, to }), /Too many/);
}
run().catch(error => { console.error(error); process.exitCode = 1; });
