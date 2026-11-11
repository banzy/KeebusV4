'use strict';

// Minimal in-memory stand-in for the MongoDB calls the fact engine makes.
// Only for tests: equality, $gt/$gte/$lt/$lte/$ne filters; $set, $setOnInsert,
// $inc, $min, $max, $push, $addToSet updates; sort, limit, toArray, next.

function plain(value) {
  if (value instanceof Date) return value.getTime();
  if (value && typeof value === 'object' && typeof value.toHexString === 'function') return value.toHexString();
  return value;
}

function compare(a, b) {
  const left = plain(a);
  const right = plain(b);
  if (left === right) return 0;
  if (left === undefined || left === null) return -1;
  if (right === undefined || right === null) return 1;
  return left < right ? -1 : 1;
}

function same(a, b) {
  if (Array.isArray(a) || Array.isArray(b)) return JSON.stringify(a) === JSON.stringify(b);
  return compare(a, b) === 0 && plain(a) === plain(b);
}

function matches(doc, filter = {}) {
  return Object.entries(filter).every(([key, condition]) => {
    const value = doc[key];
    if (condition && typeof condition === 'object' && !(condition instanceof Date) &&
        Object.keys(condition).some((name) => name.startsWith('$'))) {
      return Object.entries(condition).every(([op, operand]) => {
        if (op === '$gt') return value !== undefined && compare(value, operand) > 0;
        if (op === '$gte') return value !== undefined && compare(value, operand) >= 0;
        if (op === '$lt') return value !== undefined && compare(value, operand) < 0;
        if (op === '$lte') return value !== undefined && compare(value, operand) <= 0;
        if (op === '$ne') return !same(value, operand);
        if (op === '$in') return operand.some((item) => same(value, item));
        throw new Error(`fakeDb: unsupported operator ${op}`);
      });
    }
    return same(value, condition);
  });
}

function applyUpdate(doc, update, inserting) {
  for (const [op, fields] of Object.entries(update)) {
    for (const [key, value] of Object.entries(fields)) {
      if (op === '$set') doc[key] = value;
      else if (op === '$setOnInsert') { if (inserting) doc[key] = value; }
      else if (op === '$inc') doc[key] = (doc[key] || 0) + value;
      else if (op === '$min') { if (doc[key] === undefined || doc[key] === null || compare(value, doc[key]) < 0) doc[key] = value; }
      else if (op === '$max') { if (doc[key] === undefined || doc[key] === null || compare(value, doc[key]) > 0) doc[key] = value; }
      else if (op === '$push') doc[key] = [...(doc[key] || []), value];
      else if (op === '$addToSet') {
        const list = doc[key] || [];
        doc[key] = list.some((item) => same(item, value)) ? list : [...list, value];
      } else throw new Error(`fakeDb: unsupported update ${op}`);
    }
  }
}

function cursor(docs) {
  let rows = docs;
  const api = {
    sort(spec) {
      const entries = Object.entries(spec);
      rows = [...rows].sort((a, b) => {
        for (const [key, direction] of entries) {
          const result = compare(a[key], b[key]);
          if (result) return result * direction;
        }
        return 0;
      });
      return api;
    },
    limit(count) { rows = rows.slice(0, count); return api; },
    maxTimeMS() { return api; },
    async toArray() { return rows.map((row) => ({ ...row })); },
    async next() { return rows.length ? { ...rows[0] } : null; }
  };
  return api;
}

function createFakeDb({ failOn } = {}) {
  const store = new Map();
  const calls = { updateOne: 0, find: 0 };
  function rows(name) {
    if (!store.has(name)) store.set(name, []);
    return store.get(name);
  }
  function collection(name) {
    const guard = () => { if (failOn && failOn(name)) throw new Error(`fake failure on ${name}`); };
    return {
      find(filter = {}) {
        guard();
        calls.find += 1;
        return cursor(rows(name).filter((doc) => matches(doc, filter)));
      },
      async findOne(filter = {}) {
        guard();
        const doc = rows(name).find((row) => matches(row, filter));
        return doc ? { ...doc } : null;
      },
      async updateOne(filter, update, options = {}) {
        guard();
        calls.updateOne += 1;
        const doc = rows(name).find((row) => matches(row, filter));
        if (doc) {
          applyUpdate(doc, update, false);
          return { matchedCount: 1, modifiedCount: 1 };
        }
        if (!options.upsert) return { matchedCount: 0, modifiedCount: 0 };
        const created = {};
        for (const [key, value] of Object.entries(filter)) {
          if (!(value && typeof value === 'object' && !(value instanceof Date))) created[key] = value;
        }
        if (rows(name).some((row) => same(row._id, created._id))) {
          const error = new Error('E11000 duplicate key');
          error.code = 11000;
          throw error;
        }
        applyUpdate(created, update, true);
        rows(name).push(created);
        return { matchedCount: 0, modifiedCount: 0, upsertedCount: 1 };
      },
      async insertOne(doc) {
        rows(name).push({ ...doc });
        return { insertedId: doc._id };
      },
      async deleteMany() {
        const count = rows(name).length;
        store.set(name, []);
        return { deletedCount: count };
      },
      async createIndexes() { return []; }
    };
  }
  return { collection, all: (name) => rows(name).map((row) => ({ ...row })), calls };
}

module.exports = { createFakeDb };
