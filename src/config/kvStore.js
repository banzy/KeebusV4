const chalk = require('chalk');
const { getDb } = require('./database');

const KV_COLLECTION = 'kv_store';

/**
 * MongoDB-backed key-value store.
 * Replaces Redis for simple get/set caching operations.
 * Uses a `kv_store` collection with optional TTL support.
 */

async function ensureIndexes() {
  const db = getDb();
  if (!db) return;
  try {
    await db.collection(KV_COLLECTION).createIndex(
      { key: 1 },
      { unique: true },
    );
    // TTL index: documents with an `expiresAt` field will be auto-removed
    await db.collection(KV_COLLECTION).createIndex(
      { expiresAt: 1 },
      { expireAfterSeconds: 0 },
    );
  } catch (err) {
    // Indexes may already exist
    if (err.code !== 85 && err.code !== 86) {
      console.warn('KV store indexing warning:', err.message);
    }
  }
}

async function getAsync(key) {
  const db = getDb();
  if (!db) return null;
  try {
    const doc = await db.collection(KV_COLLECTION).findOne({ key });
    if (!doc) return null;
    // Check manual expiry (TTL index may have lag)
    if (doc.expiresAt && doc.expiresAt < new Date()) return null;
    return doc.value;
  } catch (err) {
    console.error('KV getAsync error:', err.message);
    return null;
  }
}

async function setAsync(key, value, ttlSeconds = 0) {
  const db = getDb();
  if (!db) return false;
  try {
    const valStr = typeof value === 'string' ? value : JSON.stringify(value);
    const doc = { key, value: valStr, updatedAt: new Date() };
    if (ttlSeconds > 0) {
      doc.expiresAt = new Date(Date.now() + ttlSeconds * 1000);
    } else {
      doc.expiresAt = null;
    }
    await db.collection(KV_COLLECTION).updateOne(
      { key },
      { $set: doc },
      { upsert: true },
    );
    return true;
  } catch (err) {
    console.error('KV setAsync error:', err.message);
    return false;
  }
}

async function delAsync(key) {
  const db = getDb();
  if (!db) return 0;
  try {
    const result = await db.collection(KV_COLLECTION).deleteOne({ key });
    return result.deletedCount;
  } catch (err) {
    console.error('KV delAsync error:', err.message);
    return 0;
  }
}

async function delByPattern(pattern) {
  const db = getDb();
  if (!db) return 0;
  try {
    // Convert glob-style pattern to regex (e.g., "api_current_fail:*" → /^api_current_fail:/)
    const regexStr = pattern.replace(/\*/g, '.*').replace(/\?/g, '.');
    const regex = new RegExp('^' + regexStr);
    const result = await db.collection(KV_COLLECTION).deleteMany({ key: regex });
    return result.deletedCount;
  } catch (err) {
    console.error('KV delByPattern error:', err.message);
    return 0;
  }
}

async function findKeys(pattern) {
  const db = getDb();
  if (!db) return [];
  try {
    const regexStr = pattern.replace(/\*/g, '.*').replace(/\?/g, '.');
    const regex = new RegExp('^' + regexStr);
    const docs = await db.collection(KV_COLLECTION).find(
      { key: regex },
      { projection: { key: 1, _id: 0 } },
    ).toArray();
    return docs.map((d) => d.key);
  } catch (err) {
    console.error('KV findKeys error:', err.message);
    return [];
  }
}

async function flushAll() {
  const db = getDb();
  if (!db) return false;
  try {
    await db.collection(KV_COLLECTION).deleteMany({});
    return true;
  } catch (err) {
    console.error('KV flushAll error:', err.message);
    return false;
  }
}

function isKvAvailable() {
  return Boolean(getDb());
}

module.exports = {
  ensureIndexes,
  getAsync,
  setAsync,
  delAsync,
  delByPattern,
  findKeys,
  flushAll,
  isKvAvailable,
  KV_COLLECTION,
};
