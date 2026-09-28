const chalk = require('chalk');
const { getDb, getBackupDb } = require('../config/database');
const { safeObjectId, objectIdFromEpoch, getUnixTimeObjectId, getDateObjectId } = require('../utils/objectId');
const simplify = require('../utils/simplify');

const dbService = {
  getDb() {
    return getDb();
  },

  preCheckEntryKey(obj, keys = []) {
    if (!obj || typeof obj !== 'object') return false;
    for (const k of keys) {
      if (obj[k] === undefined) return false;
    }
    return true;
  },

  async insertRecord(collectionName, obj, cb) {
    try {
      if (!obj) {
        if (cb) cb(false);
        return false;
      }
      const db = getDb();
      if (!db) {
        if (cb) cb(false);
        return false;
      }

      const doc = { ...obj };
      if (doc._id) doc._id = safeObjectId(doc._id);

      const result = await db.collection(collectionName).insertOne(doc);
      console.log(chalk.yellow(`${result.insertedId} INSERTED in MAIN: ${collectionName}`));
      if (cb) cb(result.insertedId);
      return result.insertedId;
    } catch (err) {
      console.error('insertRecord failed:', err.message);
      if (cb) cb(false);
      return false;
    }
  },

  async upsertRecord(collectionName, query, data, cb) {
    try {
      const db = getDb();
      if (!db) {
        if (cb) cb(false);
        return false;
      }
      const doc = { ...data };
      if (doc._id) doc._id = safeObjectId(doc._id);

      const result = await db.collection(collectionName).replaceOne(query, doc, { upsert: true });
      console.log(chalk.yellow(`Document UPSERTED in: ${collectionName}`));
      const ret = { ok: result.acknowledged ? 1 : 0 };
      if (cb) cb(ret);
      return ret;
    } catch (err) {
      console.error('upsertRecord failed:', err.message);
      if (cb) cb(false);
      return false;
    }
  },

  async insertRecordOnBackup(collectionName, obj, cb) {
    try {
      const backupDb = getBackupDb();
      if (!backupDb || !obj) {
        if (cb) cb(false);
        return false;
      }
      const doc = { ...obj };
      if (doc._id) doc._id = safeObjectId(doc._id);
      if (doc.idTime === undefined) doc.idTime = new Date();

      const result = await backupDb.collection(collectionName).insertOne(doc);
      console.log(chalk.yellow(`${result.insertedId} INSERTED in BACKUP: ${collectionName}`));
      if (cb) cb(result.insertedId);
      return result.insertedId;
    } catch (err) {
      console.error('insertRecordOnBackup failed:', err.message);
      if (cb) cb(false);
      return false;
    }
  },

  async updateOneRecord(collectionName, select, set, cb) {
    try {
      const db = getDb();
      if (!db) {
        if (cb) cb({});
        return {};
      }
      let query = { ...select };
      if (query._id) query._id = safeObjectId(query._id);

      const result = await db.collection(collectionName).updateOne(query, { $set: set });
      const ret = {
        nModified: result.modifiedCount,
        ok: result.acknowledged ? 1 : 0,
      };
      if (cb) cb(ret);
      return ret;
    } catch (err) {
      console.error('updateOneRecord failed:', err.message);
      if (cb) cb({});
      return {};
    }
  },

  async updateRecords(collectionName, select, set, cb) {
    try {
      const db = getDb();
      if (!db) {
        if (cb) cb({ updated: false });
        return { updated: false };
      }
      let query = { ...select };
      if (query._id) query._id = safeObjectId(query._id);

      const result = await db.collection(collectionName).updateMany(query, { $set: set });
      const ret = {
        ok: result.acknowledged ? 1 : 0,
        nModified: result.modifiedCount,
      };
      if (cb) cb(ret);
      return ret;
    } catch (err) {
      console.error('updateRecords failed:', err.message);
      if (cb) cb({ error: err.message });
      return { error: err.message };
    }
  },

  async getRecordsMap(collectionName, query = {}, projection = {}, limit = 0, sort = 1, cb) {
    try {
      const db = getDb();
      if (!db) {
        if (cb) cb(null, []);
        return [];
      }

      let cursor = db.collection(collectionName).find(query);
      if (projection && Object.keys(projection).length > 0) {
        cursor = cursor.project(projection);
      }
      if (sort) {
        cursor = cursor.sort(typeof sort === 'object' ? sort : { _id: sort });
      }
      if (limit > 0) {
        cursor = cursor.limit(limit);
      }

      const results = await cursor.toArray();
      if (cb) cb(null, results);
      return results;
    } catch (err) {
      console.error(`getRecordsMap failed on ${collectionName}:`, err.message);
      if (cb) cb(err, []);
      return [];
    }
  },

  async getRecordsMapProm(collectionName, query = {}, projection = {}, limit = 0, sort = 1) {
    return this.getRecordsMap(collectionName, query, projection, limit, sort);
  },

  async getRecords(collectionName, query = {}, projection = {}, limit = 0, sort = 1, cb) {
    const results = await this.getRecordsMap(collectionName, query, projection, limit, sort);
    if (cb) cb(null, results);
    return results;
  },

  // Multi-parameter series for /getparamsrecs:
  // { IL0: [[[epochSec, v], ...]], PW0: [[...]], ... }, or false when empty.
  async getRecordsParams(q, cb) {
    const db = getDb();
    if (!db) {
      if (cb) cb(false);
      return false;
    }

    q.idDevice = String(q.idDevice || '');
    const wanted = q.params || ['IL0', 'PW0', 'PF0', 'KW0', 'KR0'];
    const limit = parseInt(q.limit, 10) || 14400;
    const collectionName = 'kvalues_' + q.idDevice.substring(2, 5);
    const query = {
      idDevice: q.idDevice,
      _id: {
        $lte: safeObjectId(q.a) || objectIdFromEpoch(Math.floor(Date.now() / 1000) + 120),
      },
    };
    if (q.b !== undefined) query._id.$gte = safeObjectId(q.b);

    try {
      const records = await db
        .collection(collectionName)
        .find(query)
        .project({ reads: 1 })
        .sort({ _id: 1 })
        .limit(limit)
        .toArray();

      if (records.length === 0 || !records[0].reads) {
        if (cb) cb(false);
        return false;
      }

      const series = {};
      wanted.forEach((w) => {
        series[w] = [];
      });
      records.forEach((rec) => {
        if (!Array.isArray(rec.reads)) return;
        const ts = getUnixTimeObjectId(rec._id);
        wanted.forEach((w) => {
          const read = rec.reads.find((r) => r.k === w);
          if (read !== undefined) series[w].push([ts, read.v]);
        });
      });

      const obj = {};
      wanted.forEach((w) => {
        obj[w] = [series[w]];
      });
      if (cb) cb(obj);
      return obj;
    } catch (err) {
      console.error('getRecordsParams error:', err.message);
      if (cb) cb(false);
      return false;
    }
  },

  // Single-parameter series for /apigraph: { avg, dataset: [[epochMs, v], ...] }.
  async getRecordbyParam(q, cb) {
    const db = getDb();
    if (!db) {
      const empty = { avg: 0, dataset: [] };
      if (cb) cb(empty);
      return empty;
    }

    q.idDevice = String(q.idDevice || '');
    const limit = parseInt(q.limit, 10) || 14400;
    const collectionName = 'kvalues_' + q.idDevice.substring(2, 5);
    const objq = {
      query: {
        idDevice: q.idDevice,
        _id: {
          $lte: safeObjectId(q.a) || objectIdFromEpoch(Math.floor(Date.now() / 1000) + 120),
        },
      },
      projection: { reads: { $elemMatch: { k: q.param } } },
    };

    let sort = { _id: -1 };
    let needReverse = false;
    const preferFresh =
      q.preferFresh === true ||
      String(q.preferFresh).toLowerCase() === 'true' ||
      String(q.preferFresh) === '1';

    if (q.b !== undefined) {
      objq.query._id['$gte'] = safeObjectId(q.b);
      if (preferFresh) {
        sort = { _id: -1 };
        needReverse = true;
      } else {
        sort = { _id: 1 };
        needReverse = false;
      }
    }

    try {
      const records = await db
        .collection(collectionName)
        .find(objq.query)
        .project(objq.projection)
        .sort(sort)
        .limit(limit)
        .toArray();

      let obj = { dataset: [], avg: 0 };
      let sum = 0;
      let n = 0;

      if (records.length > 0 && records[0].reads) {
        records.forEach((m) => {
          if (m.reads && m.reads.length > 0) {
            const yval = m.reads[0].v || 0;
            obj.dataset.push([1e3 * getUnixTimeObjectId(m._id), yval]);
            sum += parseFloat(yval);
            n++;
          }
        });

        if (obj.dataset.length > 1) {
          if (needReverse || q.reverse) obj.dataset.reverse();
          if (parseInt(q.smp, 10) > 1 && obj.dataset.length > 64) {
            obj.dataset = simplify(obj.dataset, parseInt(q.smp, 10), false);
          }
          obj.avg = n > 0 ? Math.round(sum / n) : 0;
        }

        if (limit === 1 && obj.dataset.length > 0) {
          obj = obj.dataset[0];
        }
      } else {
        const now = Date.now();
        obj = {
          avg: 0,
          dataset: [
            [now, 0],
            [now + 1000, 0],
            [now + 2000, 0],
            [now + 3000, 0],
            [now + 4000, 0],
          ],
        };
      }

      if (cb) cb(obj);
      return obj;
    } catch (err) {
      console.error('getRecordbyParam error:', err.message);
      const empty = { avg: 0, dataset: [] };
      if (cb) cb(empty);
      return empty;
    }
  },

  async readFromInterval(q, cb) {
    let limit = parseInt(q.limit, 10) || 1;
    if (!q.unit) {
      q.error = true;
      if (cb) cb(q);
      return q;
    }

    q.company = q.unit.substring(2, 5);
    const collectionName = 'kvalues_' + q.company;
    const simpl = q.simplify || 0;
    const idUnit = q.unit || '110100001';
    const reads =
      q.param === undefined
        ? { idTime: 1, reads: 1, _id: 0 }
        : {
            idTime: 1,
            reads: { $elemMatch: { k: q.param.toUpperCase() } },
            _id: 0,
          };
    let sort = -1;
    let query = { idDevice: idUnit };
    let dataset = false;
    let now = true;

    if (q.gte !== undefined) {
      now = false;
      let gteNum = q.gte;
      if (!isNaN(Date.parse(gteNum))) gteNum = parseInt(Date.parse(gteNum) / 1000, 10);
      if (gteNum > 1.5e9 && gteNum < 5e9) {
        query._id = { $gte: objectIdFromEpoch(gteNum) };
        sort = 1;
        limit = 1440 * 7;
        dataset = true;
      }
    }
    if (q.lte !== undefined) {
      now = false;
      let lteNum = q.lte;
      if (!isNaN(Date.parse(lteNum))) lteNum = parseInt(Date.parse(lteNum) / 1000, 10);
      if (lteNum > 1.5e9 && lteNum < 5e9) {
        query._id = { ...query._id, $lte: objectIdFromEpoch(lteNum) };
        sort = 1;
        limit = 1440 * 7;
        dataset = true;
      }
    }

    try {
      const rs = await this.getRecordsMap(collectionName, query, reads, limit, sort);
      let result;
      if (
        ((!rs[0] || !rs[0].reads) && !now) ||
        ((!rs || !rs.reads) && now && (!rs[0] || !rs[0].reads))
      ) {
        result = [];
      } else if (dataset) {
        const data = rs.map((item) => [
          parseInt(Date.parse(item.idTime) / 1000, 10),
          item.reads && item.reads[0] ? item.reads[0].v : 0,
        ]);
        const sVal = parseInt(simpl, 10);
        result = !isNaN(sVal) && sVal > 0 && sVal < 256 ? simplify(data, sVal, false) : data;
      } else {
        result = rs;
      }

      if (cb) cb(result);
      return result;
    } catch (err) {
      console.error('readFromInterval error:', err.message);
      if (cb) cb([]);
      return [];
    }
  },

  async getElemRecords(collectionName, idDevice, elemMatch) {
    const db = getDb();
    if (!db) return [];
    try {
      return await db
        .collection(collectionName)
        .find({ idDevice, reads: { $elemMatch: elemMatch } })
        .toArray();
    } catch (e) {
      console.error('getElemRecords error:', e.message);
      return [];
    }
  },

  async removeRecord(collectionName, idDevice, elemMatch) {
    const db = getDb();
    if (!db) return false;
    try {
      const res = await db
        .collection(collectionName)
        .deleteOne({ idDevice, reads: { $elemMatch: elemMatch } });
      return res.deletedCount > 0;
    } catch (e) {
      console.error('removeRecord error:', e.message);
      return false;
    }
  },

  async removeRecords(collectionName, idDevice, elemMatch) {
    const db = getDb();
    if (!db) return false;
    try {
      const res = await db
        .collection(collectionName)
        .deleteMany({ idDevice, reads: { $elemMatch: elemMatch } });
      return res.deletedCount;
    } catch (e) {
      console.error('removeRecords error:', e.message);
      return 0;
    }
  },

  async duplicateDoc(collectionName, id, cb) {
    const db = getDb();
    if (!db) {
      if (cb) cb(false);
      return false;
    }
    try {
      const doc = await db.collection(collectionName).findOne({ _id: safeObjectId(id) });
      if (doc) {
        delete doc._id;
        doc.duplicatedAt = new Date();
        const res = await db.collection(collectionName).insertOne(doc);
        if (cb) cb(res.insertedId);
        return res.insertedId;
      }
      if (cb) cb(false);
      return false;
    } catch (e) {
      console.error('duplicateDoc error:', e.message);
      if (cb) cb(false);
      return false;
    }
  },

  async distincts(collectionName, field) {
    const db = getDb();
    if (!db) return [];
    try {
      return await db.collection(collectionName).distinct(field);
    } catch (e) {
      console.error('distincts error:', e.message);
      return [];
    }
  },

  async getCollectionSize(collectionName, cb) {
    const db = getDb();
    if (!db) {
      if (cb) cb({ collection: collectionName, size: '0Mb' });
      return { collection: collectionName, size: '0Mb' };
    }
    try {
      // MongoDB stats command
      const stats = await db.command({ collStats: collectionName });
      const sizeMb = Math.round((stats.size || 0) / 1048576) + 'Mb';
      const ret = { collection: collectionName, size: sizeMb };
      if (cb) cb(ret);
      return ret;
    } catch (e) {
      console.error('getCollectionSize error:', e.message);
      const ret = { collection: collectionName, size: '0Mb' };
      if (cb) cb(ret);
      return ret;
    }
  },

  async getDBCollections(cb) {
    const db = getDb();
    if (!db) {
      if (cb) cb([]);
      return [];
    }
    try {
      const collections = await db.listCollections().toArray();
      if (cb) cb(collections);
      return collections;
    } catch (e) {
      console.error('getDBCollections error:', e.message);
      if (cb) cb([]);
      return [];
    }
  },
};

module.exports = dbService;
