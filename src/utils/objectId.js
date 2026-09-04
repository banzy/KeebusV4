const { ObjectId } = require('mongodb');

function safeObjectId(id) {
  if (!id) return null;
  if (id instanceof ObjectId) return id;
  if (typeof id === 'string' && id.length === 24 && /^[0-9a-fA-F]{24}$/.test(id)) {
    try {
      return new ObjectId(id);
    } catch (e) {
      return id;
    }
  }
  return id;
}

function getUnixTimeObjectId(_id) {
  if (!_id) return 0;
  const tm = _id.toString().substring(0, 8);
  return parseInt(tm, 16) || 0;
}

function getDateObjectId(_id) {
  return new Date(getUnixTimeObjectId(_id) * 1000);
}

function objectIdFromDate(date) {
  const d = typeof date === 'string' ? new Date(date) : date;
  const hexSeconds = Math.floor(d.getTime() / 1000).toString(16).padStart(8, '0');
  return new ObjectId(hexSeconds + '0000000000000000');
}

function dateFromObjectId(objectId) {
  if (!objectId) return new Date();
  const hex = objectId.toString().substring(0, 8);
  return new Date(parseInt(hex, 16) * 1000);
}

function objectIdFromEpoch(timestamp) {
  let ts = Number(timestamp);
  if (ts > 1e12) ts = Math.floor(ts / 1000);
  const hex = Math.floor(ts).toString(16).padStart(8, '0');
  return new ObjectId(hex + '0000000000000000');
}

function objectIdToDate(objectIdStr) {
  return dateFromObjectId(objectIdStr);
}

module.exports = {
  safeObjectId,
  getUnixTimeObjectId,
  getDateObjectId,
  objectIdFromDate,
  dateFromObjectId,
  objectIdFromEpoch,
  objectIdToDate,
  ObjectId,
};
