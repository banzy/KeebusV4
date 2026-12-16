'use strict';
const assert = require('assert');
const { createFakeDb } = require('./testing/fakeDb');
const { investigate } = require('./investigate');
const at = m => new Date(Date.parse('2026-12-01T00:00Z') + m * 60000);
async function run() {
  const db = createFakeDb();
  for (const [id, start, end, state, units, orderRef] of [
    ['a', 0, 5, 'RUNNING', 100, '123'], ['b', 5, 10, 'STOPPED', 0, '123'],
    ['c', 10, 15, 'RUNNING', 50, null], ['d', 15, 20, 'RUNNING', 200, '456'],
  ]) await db.collection('intel_segments').insertOne({ _id: id, line: 'B13', start: at(start), end: at(end), state, units, orderRef });
  await db.collection('intel_order_runs').insertOne({ _id: 'B13|123', line: 'B13', orderRef: '123', productId: 'P1', productName: 'Product A', plannedItems: 999, privateNote: 'PRIVATE' });
  const query = (from = 0, to = 20) => investigate(db, { line: 'B13', from: at(from).toISOString(), to: at(to).toISOString() });
  const result = await query();
  assert.equal(result.orders.attributedMinutes, 15);
  assert.equal(result.orders.unassignedMinutes, 5);
  assert.equal(result.orders.rows[0].recordedUnits, 100);
  assert.equal(result.orders.rows[0].runningUnitsPerMinute, 20);
  assert.equal(result.orders.rows[0].productName, 'Product A');
  assert.equal(result.orders.rows[1].productName, null);
  assert(!JSON.stringify(result.orders).includes('PRIVATE'));
  assert(!JSON.stringify(result.orders).includes('999'));
  const partial = await query(1);
  assert.equal(partial.orders.rows[0].runningUnitsPerMinute, null);
  assert.equal(partial.orders.rows[0].attributedCountsComplete, false);
  assert.equal((await query(20, 25)).orders.missingMinutes, 5);
  assert.equal((await query(10, 15)).orders.rows.length, 0);
  await db.collection('intel_segments').insertOne({ _id: 'overlap', line: 'B13', start: at(0), end: at(5), state: 'RUNNING', units: 10, orderRef: '456' });
  const overlap = await query();
  assert.equal(overlap.orders.attributedMinutes, null);
  assert(overlap.orders.rows.every(r => r.recordedUnits === null));
  console.log('order evidence tests passed');
}
run().catch(e => { console.error(e); process.exitCode = 1; });
