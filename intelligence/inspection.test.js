'use strict';

const assert = require('assert');
const {
  MAX_LIMIT,
  isAuthorized,
  isMasterUser,
  buildInspectionQuery
} = require('./inspection');

assert.strictEqual(isAuthorized({ headers: { authorization: 'secret' } }, 'secret'), true);
assert.strictEqual(isAuthorized({ headers: { authorization: 'wrong' } }, 'secret'), false);
assert.strictEqual(isAuthorized({ headers: {} }, undefined, undefined), false);
assert.strictEqual(isMasterUser({ name: 'master010' }), true);
assert.strictEqual(isMasterUser({ name: 'operator010' }), false);

const query = buildInspectionQuery({
  line: 'B85',
  deviceId: '110100003',
  from: '2026-01-01',
  to: '2026-01-02',
  limit: '25'
}, 'timestamp');
assert.strictEqual(query.filter.line, 'B85');
assert.strictEqual(query.filter.deviceId, '110100003');
assert.strictEqual(query.limit, 25);
assert.strictEqual(query.filter.timestamp.$gte.toISOString(), '2026-01-01T00:00:00.000Z');
assert.strictEqual(query.filter.timestamp.$lte.toISOString(), '2026-01-02T00:00:00.000Z');

assert.strictEqual(buildInspectionQuery({ from: '2026-01-01', to: '2026-01-02' }, 'timestamp').limit, 100);
assert.throws(
  () => buildInspectionQuery({ from: '2026-01-02', to: '2026-01-01' }, 'timestamp'),
  /to must be after from/
);
assert.throws(
  () => buildInspectionQuery({ from: '2026-01-01', to: '2026-01-02', limit: MAX_LIMIT + 1 }, 'timestamp'),
  /limit must be/
);

console.log('timeline inspection checks passed');
