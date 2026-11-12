'use strict';

// Minimal in-memory stand-in for the MongoDB calls hub features make. Tests
// only. It follows the shape of the real driver in this project (mongodb 5.x):
// findOneAndUpdate resolves to a ModifyResult ({ value, ok }), not the document.
//
// Supported: insertOne, createIndex (no-op), findOneAndUpdate ($inc,
// $setOnInsert, $set, upsert, includeResultMetadata), updateOne, bulkWrite (updateOne ops),
// find().sort() with toArray or async iteration and an optional
// projection, distinct, aggregate([$match, $group {$sum,$addToSet}, $sort]),
// countDocuments. Filters: equality plus $ne, $gte, $lte.

const clone = (value) => (value === undefined ? value : structuredClone(value));
const asNumber = (value) => (value instanceof Date ? value.getTime() : value);

function matches(doc, filter = {}) {
  return Object.entries(filter).every(([key, condition]) => {
    const value = doc[key];
    const isOperator =
      condition && typeof condition === 'object' && !(condition instanceof Date) &&
      Object.keys(condition).some((name) => name.startsWith('$'));
    if (!isOperator) return asNumber(value) === asNumber(condition);
    return Object.entries(condition).every(([op, operand]) => {
      if (op === '$ne') return value !== operand && !(value === undefined && operand === null);
      if (op === '$gte') return value !== undefined && asNumber(value) >= asNumber(operand);
      if (op === '$lte') return value !== undefined && asNumber(value) <= asNumber(operand);
      throw new Error(`fakeDb: unsupported operator ${op}`);
    });
  });
}

function applyUpdate(doc, update, inserting) {
  for (const [op, fields] of Object.entries(update)) {
    for (const [key, value] of Object.entries(fields)) {
      if (op === '$inc') doc[key] = (doc[key] || 0) + value;
      else if (op === '$set') doc[key] = value;
      else if (op === '$setOnInsert') { if (inserting && doc[key] === undefined) doc[key] = value; }
      else throw new Error(`fakeDb: unsupported update ${op}`);
    }
  }
}

function project(doc, projection) {
  if (!projection) return clone(doc);
  const out = {};
  const include = Object.entries(projection).filter(([, v]) => v).map(([k]) => k);
  if (projection._id !== 0 && doc._id !== undefined) out._id = doc._id;
  for (const key of include) if (key !== '_id' && doc[key] !== undefined) out[key] = clone(doc[key]);
  return out;
}

function createCollection(rows) {
  let nextId = 1;
  return {
    rows,
    async createIndex() { return 'idx'; },
    async insertOne(doc) {
      const stored = clone(doc);
      if (stored._id === undefined) stored._id = `id${nextId++}`;
      rows.push(stored);
      return { acknowledged: true, insertedId: stored._id };
    },
    async updateOne(filter, update, options = {}) {
      let doc = rows.find((row) => matches(row, filter));
      let inserting = false;
      if (!doc && options.upsert) {
        inserting = true;
        doc = {};
        for (const [k, v] of Object.entries(filter)) if (!(v && typeof v === 'object')) doc[k] = v;
        if (doc._id === undefined) doc._id = `id${nextId++}`;
        rows.push(doc);
      }
      if (!doc) return { matchedCount: 0, upsertedCount: 0 };
      applyUpdate(doc, update, inserting);
      return { matchedCount: inserting ? 0 : 1, upsertedCount: inserting ? 1 : 0 };
    },
    async bulkWrite(operations) {
      let upsertedCount = 0;
      for (const op of operations) {
        const { filter, update, upsert } = op.updateOne;
        upsertedCount += (await this.updateOne(filter, update, { upsert })).upsertedCount;
      }
      return { ok: 1, upsertedCount };
    },
    async findOneAndUpdate(filter, update, options = {}) {
      await this.updateOne(filter, update, options);
      const doc = rows.find((row) => matches(row, filter));
      const value = doc ? clone(doc) : null;
      // mongodb 5.x: ModifyResult unless includeResultMetadata is false.
      return options.includeResultMetadata === false ? value : { value, ok: 1 };
    },
    find(filter = {}, options = {}) {
      let list = rows.filter((row) => matches(row, filter));
      const api = {
        sort(spec) {
          const entries = Object.entries(spec);
          list = [...list].sort((a, b) => {
            for (const [key, dir] of entries) {
              if (a[key] === b[key]) continue;
              return (a[key] < b[key] ? -1 : 1) * dir;
            }
            return 0;
          });
          return api;
        },
        async toArray() { return list.map((row) => project(row, options.projection)); },
        async *[Symbol.asyncIterator]() { for (const row of list) yield project(row, options.projection); },
      };
      return api;
    },
    async distinct(field, filter = {}) {
      const seen = [];
      for (const row of rows.filter((r) => matches(r, filter))) {
        if (row[field] !== undefined && !seen.includes(row[field])) seen.push(row[field]);
      }
      return seen;
    },
    async countDocuments(filter = {}) { return rows.filter((row) => matches(row, filter)).length; },
    aggregate(pipeline) {
      return {
        async toArray() {
          let list = rows.map(clone);
          for (const stage of pipeline) {
            if (stage.$match) list = list.filter((row) => matches(row, stage.$match));
            else if (stage.$group) {
              const groups = new Map();
              const { _id: idSpec, ...accumulators } = stage.$group;
              for (const row of list) {
                let id;
                if (typeof idSpec === 'string') id = row[idSpec.slice(1)];
                else {
                  id = {};
                  for (const [k, ref] of Object.entries(idSpec)) id[k] = row[ref.slice(1)];
                }
                const key = JSON.stringify(id);
                if (!groups.has(key)) groups.set(key, { _id: id });
                const group = groups.get(key);
                for (const [name, acc] of Object.entries(accumulators)) {
                  if (acc.$sum !== undefined) group[name] = (group[name] || 0) + acc.$sum;
                  else if (acc.$addToSet !== undefined) {
                    const v = row[acc.$addToSet.slice(1)];
                    group[name] = group[name] || [];
                    if (!group[name].includes(v)) group[name].push(v);
                  } else throw new Error('fakeDb: unsupported accumulator');
                }
              }
              list = [...groups.values()];
            } else if (stage.$sort) {
              const [[key, dir]] = Object.entries(stage.$sort);
              list = [...list].sort((a, b) => (a[key] === b[key] ? 0 : (a[key] < b[key] ? -1 : 1) * dir));
            } else throw new Error('fakeDb: unsupported stage');
          }
          return list;
        },
      };
    },
  };
}

function createFakeDb(databaseName = 'fake') {
  const store = new Map();
  return {
    databaseName,
    collection(name) {
      if (!store.has(name)) store.set(name, createCollection([]));
      return store.get(name);
    },
    rows(name) { return this.collection(name).rows; },
  };
}

module.exports = { createFakeDb };
