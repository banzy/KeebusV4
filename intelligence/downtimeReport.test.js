'use strict';

const assert = require('assert');
const { parseArgs, summarizeStops } = require('./downtimeReport');

const query = parseArgs([
  'B13',
  '2026-10-01T00:00:10Z',
  '2026-10-01T00:01:20Z'
]);
const start = Date.parse('2026-10-01T00:00:00Z') / 1000;
const result = summarizeStops([
  { from: start, to: start + 60, subcat: 'IL01' },
  { from: start + 20, to: start + 40, subcat: 'IL01' },
  { from: start + 30, to: start + 90, subcat: 'IE12' },
  { from: start, to: start + 90, subcat: 'SAPREPORTED' },
  { from: start + 20, to: 0, subcat: 'OPEN' }
], query);

assert.strictEqual(result.downtimeSeconds, 70);
assert.strictEqual(result.ambiguousSeconds, 30);
assert.deepStrictEqual(result.reasons, [
  { code: 'IE12', stopCount: 1, seconds: 20 },
  { code: 'IL01', stopCount: 2, seconds: 20 },
  { code: 'SAPREPORTED', stopCount: 1, seconds: 0 }
]);
assert.strictEqual(result.invalidRecordCount, 1);
assert.strictEqual(result.stopCount, 4);
assert.throws(() => parseArgs(['B13', '2026-10-01', '2026-10-02']), /timezone/);
assert.throws(() => parseArgs(['B13', '2026-10-02T00:00:00Z', '2026-10-01T00:00:00Z']), /Date range/);

console.log('downtime report checks passed');
