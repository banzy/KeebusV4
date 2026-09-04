'use strict';

const MAX_LIMIT = 1000;

function isAuthorized(req, ...credentials) {
  const authorization = req && req.headers && req.headers.authorization;
  return credentials.some((credential) => (
    typeof credential === 'string' && credential.length > 0 && authorization === credential
  ));
}

function isMasterUser(user) {
  return Boolean(user && user.name === 'master010');
}

function parseDate(value, name) {
  const date = new Date(value);
  if (!value || !Number.isFinite(date.getTime())) {
    const error = new Error(`Invalid ${name}`);
    error.statusCode = 400;
    throw error;
  }
  return date;
}

function parseLimit(value) {
  if (value === undefined || value === '') return 100;
  const limit = Number(value);
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
    const error = new Error(`limit must be an integer between 1 and ${MAX_LIMIT}`);
    error.statusCode = 400;
    throw error;
  }
  return limit;
}

function buildInspectionQuery(query = {}, timeField) {
  const from = parseDate(query.from, 'from');
  const to = parseDate(query.to, 'to');
  if (to < from) {
    const error = new Error('to must be after from');
    error.statusCode = 400;
    throw error;
  }

  const filter = {
    [timeField]: { $gte: from, $lte: to }
  };
  if (query.line) filter.line = String(query.line);
  if (query.deviceId) filter.deviceId = String(query.deviceId);
  return { filter, limit: parseLimit(query.limit) };
}

async function readInspectionCollection(db, collectionName, timeField, query) {
  const { filter, limit } = buildInspectionQuery(query, timeField);
  return db.collection(collectionName)
    .find(filter)
    .sort({ [timeField]: 1 })
    .limit(limit)
    .toArray();
}

module.exports = {
  MAX_LIMIT,
  isAuthorized,
  isMasterUser,
  buildInspectionQuery,
  readInspectionCollection
};
