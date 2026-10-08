'use strict';

const assert = require('assert');
const { auditReadings } = require('./counterAudit');

const from = new Date('2025-12-01T00:00:00Z');
const to = new Date('2025-12-01T00:05:00Z');
const reading = (seconds, value) => ({
  idTime: new Date(from.getTime() + seconds * 1000),
  reads: [{ k: 'CN2', v: value }]
});
const result = auditReadings([
  reading(0, 10),
  reading(20, 10),
  reading(40, 12),
  reading(200, 15),
  reading(220, 1),
  reading(240, 2)
], { line: 'B13', deviceId: '110100005', counterKey: 'CN2' }, { from, to });

assert.strictEqual(result.sampleCount, 6);
assert.strictEqual(result.usableIntervals, 3);
assert.strictEqual(result.increasedSeconds, 40);
assert.strictEqual(result.unchangedSeconds, 20);
assert.strictEqual(result.unknownSeconds, 240);
assert.strictEqual(result.observedCounterIncrease, 3);
assert.deepStrictEqual(result.qualityFlags, {
  DATA_GAP: 1,
  NEGATIVE_DELTA: 1,
  COUNTER_RESET: 1
});

console.log('counter audit checks passed');
