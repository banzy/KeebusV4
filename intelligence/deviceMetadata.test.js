'use strict';

const assert = require('assert');
const {
  DEVICE_METADATA,
  findDeviceMetadata
} = require('./deviceMetadata');

assert.strictEqual(DEVICE_METADATA.length, 16);
assert.strictEqual(
  new Set(DEVICE_METADATA.map(({ deviceId, line, counterKey }) => `${deviceId}:${line}:${counterKey}`)).size,
  DEVICE_METADATA.length
);

for (const metadata of DEVICE_METADATA) {
  assert.ok(metadata.deviceId);
  assert.ok(metadata.line);
  assert.ok(metadata.station);
  assert.ok(metadata.counterKey);
  assert.ok(metadata.counterMeaning);
  assert.strictEqual(metadata.enabled, true);
}

assert.deepStrictEqual(
  findDeviceMetadata({ deviceId: '110100003', line: 'B85', counterKey: 'CN1' }),
  DEVICE_METADATA[4]
);
assert.strictEqual(
  findDeviceMetadata({ deviceId: '110100003', line: 'UNKNOWN' }),
  null
);

console.log('device metadata checks passed');
