'use strict';

const assert = require('assert');
const { normalizeStopReport, normalizeStopTypes, reasonsForStop, unionMs } = require('./reasons');
const { normalizeOrderSnapshot } = require('./orders');

const sec = (iso) => Date.parse(iso) / 1000;

// A linestops record becomes a report keyed by line, from and to.
const report = normalizeStopReport({
  line: 'B13',
  from: sec('2025-12-05T08:56:00Z'),
  to: sec('2025-12-05T09:05:00Z'),
  category: '0',
  subcat: 'IL46',
  msg: ' ajustes etiqueta ',
  unit: ['110100005'],
  time: Date.parse('2025-12-05T10:00:00Z')
});
assert.strictEqual(report._id, `B13|${sec('2025-12-05T08:56:00Z')}|${sec('2025-12-05T09:05:00Z')}`);
assert.strictEqual(report.durationSec, 540);
assert.strictEqual(report.msg, 'ajustes etiqueta');
assert.strictEqual(report.deviceId, '110100005');
assert.strictEqual(normalizeStopReport({ line: 'B13', from: 10, to: 5 }), null);
assert.strictEqual(normalizeStopReport({ from: 1, to: 5 }), null);

// Overlapping reports are counted once.
assert.strictEqual(unionMs([[0, 10], [5, 15], [20, 30]]), 25);

const stop = { start: new Date('2025-12-05T08:55:00Z'), end: new Date('2025-12-05T09:15:00Z') };
const reports = [
  { _id: 'a', start: new Date('2025-12-05T08:56:00Z'), end: new Date('2025-12-05T09:05:00Z'), category: '0', subcat: 'IL46', msg: 'ajustes etiqueta' },
  { _id: 'b', start: new Date('2025-12-05T08:56:00Z'), end: new Date('2025-12-05T09:03:00Z'), category: '0', subcat: 'IL46' },
  { _id: 'c', start: new Date('2025-12-05T09:05:00Z'), end: new Date('2025-12-05T09:10:00Z'), category: '0', subcat: 'IL07' },
  { _id: 'd', start: new Date('2025-12-05T10:00:00Z'), end: new Date('2025-12-05T10:10:00Z'), category: '0', subcat: 'IE12' }
];
const result = reasonsForStop(stop, reports);
assert.strictEqual(result.primaryReason, 'IL46');
assert.strictEqual(result.reasons.length, 2);
assert.strictEqual(result.reasons[0].overlapSec, 540);
assert.deepStrictEqual(result.reasons[0].reportIds, ['a', 'b']);
assert.deepStrictEqual(result.reasons[0].msgs, ['ajustes etiqueta']);
assert.strictEqual(result.explainedSec, 840);
assert.strictEqual(result.coverage, 840 / 1200);
assert.strictEqual(reasonsForStop(stop, []).primaryReason, null);

// SAP stop types: one code per line, text after the first dash, duplicates once.
const codes = normalizeStopTypes('B13', [
  { grupo: 'Línea', grund: 'IL46', grdtx: 'IL46-Ajustes etiquetadora' },
  { grupo: 'Línea', grund: 'IL46', grdtx: 'IL46-Ajustes etiquetadora' },
  { grupo: 'Envasado', grund: 'IE07', grdtx: 'IE07-Dosificadora - presión' },
  { grund: null }
]);
assert.deepStrictEqual(codes.map((c) => [c._id, c.group, c.text]), [
  ['B13|IL46', 'Línea', 'Ajustes etiquetadora'],
  ['B13|IE07', 'Envasado', 'Dosificadora - presión']
]);
assert.deepStrictEqual(normalizeStopTypes('B13', { error: 'x' }), []);

// Order snapshots: one run per line and order; zero refs are ignored.
const snapshot = normalizeOrderSnapshot({
  line: 'B13', ref: '000012529501', status: 'processing', time_start: 1764741960,
  num_items: 10000, items_box: 12, RCN: 667, idproduct: 'P1', aliasref: 'SALSA', unit: '110100005',
  company: '010', tmsNow: Date.parse('2025-12-03T11:15:20Z')
});
assert.strictEqual(snapshot._id, 'B13|000012529501');
assert.strictEqual(snapshot.timeStart.toISOString(), '2025-12-03T06:06:00.000Z');
assert.strictEqual(snapshot.seenAt.toISOString(), '2025-12-03T11:15:20.000Z');
assert.strictEqual(snapshot.plannedItems, 10000);
assert.strictEqual(normalizeOrderSnapshot({ line: 'B13', ref: '0' }), null);
assert.strictEqual(normalizeOrderSnapshot({ line: 'B13', ref: '000000' }), null);

console.log('facts reasons and orders tests passed');
