'use strict';

// Reference data for the intelligence layer. Existing routes keep using their
// current mapping until the engine is explicitly enabled in a later step.
const DEVICE_METADATA = Object.freeze([
  { deviceId: '110100001', line: 'B21', station: 'B21', counterKey: 'CN1', counterMeaning: 'production count', enabled: true },
  { deviceId: '110100001', line: 'C11', station: 'C11', counterKey: 'CN2', counterMeaning: 'production count', enabled: true },
  { deviceId: '110100002', line: 'X00', station: 'X00', counterKey: 'CN1', counterMeaning: 'production count', enabled: true },
  { deviceId: '110100002', line: 'X01', station: 'X01', counterKey: 'CN2', counterMeaning: 'production count', enabled: true },
  { deviceId: '110100003', line: 'B85', station: 'B85', counterKey: 'CN1', counterMeaning: 'production count', enabled: true },
  { deviceId: '110100003', line: 'B31', station: 'B31', counterKey: 'CN3', counterMeaning: 'production count', enabled: true },
  { deviceId: '110100004', line: 'B59', station: 'B59', counterKey: 'CN1', counterMeaning: 'production count', enabled: true },
  { deviceId: '110100004', line: 'B51', station: 'B51', counterKey: 'CN2', counterMeaning: 'production count', enabled: true },
  { deviceId: '110100005', line: 'B12', station: 'B12', counterKey: 'CN1', counterMeaning: 'production count', enabled: true },
  { deviceId: '110100005', line: 'B13', station: 'B13', counterKey: 'CN2', counterMeaning: 'production count', enabled: true },
  { deviceId: '110100006', line: 'B41', station: 'B41', counterKey: 'CN1', counterMeaning: 'production count', enabled: true },
  { deviceId: '110100006', line: 'B42', station: 'B42', counterKey: 'CN2', counterMeaning: 'production count', enabled: true },
  { deviceId: '110100007', line: 'B83', station: 'B83', counterKey: 'CN1', counterMeaning: 'production count', enabled: true },
  { deviceId: '110100007', line: 'B84', station: 'B84', counterKey: 'CN2', counterMeaning: 'production count', enabled: true },
  { deviceId: '110100008', line: 'B58', station: 'B58', counterKey: 'CN1', counterMeaning: 'production count', enabled: true },
  { deviceId: '110100008', line: 'B56', station: 'B56', counterKey: 'CN2', counterMeaning: 'production count', enabled: true }
]);

function findDeviceMetadata({ deviceId, line, counterKey } = {}) {
  return DEVICE_METADATA.find((metadata) => (
    metadata.deviceId === deviceId &&
    (!line || metadata.line === line) &&
    (!counterKey || metadata.counterKey === counterKey)
  )) || null;
}

module.exports = {
  DEVICE_METADATA,
  findDeviceMetadata
};
