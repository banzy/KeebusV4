'use strict';

const { epochToDate } = require('./reasons');

function numberOrNull(value) {
  if (value === undefined || value === null || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function textOrNull(value) {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  return text ? text : null;
}

// Order rows in orders_<company> are snapshots written every few minutes while
// an order is open. One run is kept per line and order. `time_start` is not a
// stable key: snapshots of one order carry several values, some exactly one hour
// apart, so every value seen is kept in `timeStarts` instead.
function normalizeOrderSnapshot(record, now = new Date()) {
  if (!record || typeof record !== 'object') return null;
  const line = textOrNull(record.line);
  const orderRef = textOrNull(record.ref);
  if (!line || !orderRef || /^0+$/.test(orderRef)) return null;

  const seenAt = epochToDate(record.tmsNow) || epochToDate(Date.parse(record.idTime)) || now;
  return {
    _id: `${line}|${orderRef}`,
    line,
    orderRef,
    deviceId: textOrNull(record.unit),
    company: textOrNull(record.company),
    status: textOrNull(record.status) || 'unknown',
    productId: textOrNull(record.idproduct),
    productName: textOrNull(record.aliasref),
    // As sent by the order page. The unit of these two is not confirmed, so they
    // are stored as reported and not compared with counter output.
    plannedItems: numberOrNull(record.num_items),
    reportedCount: numberOrNull(record.RCN),
    itemsPerBox: numberOrNull(record.items_box),
    timeStart: epochToDate(record.time_start),
    seenAt
  };
}

module.exports = {
  normalizeOrderSnapshot
};
