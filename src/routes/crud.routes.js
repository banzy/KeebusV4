const express = require('express');
const chalk = require('chalk');
const dbService = require('../services/dbService');
const logger = require('../utils/logger');
const { unitsLines } = require('./telemetry.routes');

const router = express.Router();

// Read the raw request body as a string. Returns '' when the stream was
// already consumed by an upstream body parser (proper Content-Type) or when
// no body is sent, so callers can safely fall back to req.body.
function readRawBody(req) {
  return new Promise((resolve) => {
    if (req.readableEnded || req.complete) {
      resolve('');
      return;
    }
    let str = '';
    let settled = false;
    const done = () => {
      if (!settled) {
        settled = true;
        resolve(str);
      }
    };
    req.on('data', (chunk) => {
      str += chunk.toString();
    });
    req.on('end', done);
    req.on('error', done);
  });
}

// Parse legacy bracket-notation form bodies from field hardware, e.g.
// "collection=alerts&select%5BidDevice%5D=110010004&data%5Bways%5D=101"
// into { collection, select: { idDevice }, data: { ways } }. Mirrors the
// original monolith parser (one level of nesting) so unchangeable devices
// keep working even when they omit a recognized Content-Type header.
function parseBracketForm(str) {
  const normalized = str.replace(/%5D/g, '').replace(/%5B/g, '.');
  const preobj = {};
  normalized.replace(/([^=&]+)=([^&]*)/g, (m, key, value) => {
    preobj[decodeURIComponent(key)] = decodeURIComponent(value);
    return m;
  });
  const obj = {};
  for (const prop in preobj) {
    if (prop.indexOf('.') === -1) {
      obj[prop] = preobj[prop];
    } else {
      const arr = prop.split('.');
      if (typeof obj[arr[0]] !== 'object') obj[arr[0]] = {};
      obj[arr[0]][arr[1]] = preobj[prop];
    }
  }
  return obj;
}

// POST /insertRecord
router.post('/insertRecord', async (req, res) => {
  const q = req.body;
  try {
    if (q.collection && q.data) {
      const insertedId = await dbService.insertRecord(q.collection, q.data);
      return res.status(200).send(insertedId);
    }
    return res.status(200).send([{ inserted: false }]);
  } catch (error) {
    return res.status(200).send({ inserted: false });
  }
});

// POST /insertRecordSmp
router.post('/insertRecordSmp', async (req, res) => {
  const q = req.body;
  try {
    if (q.collection && q.data) {
      const insertedId = await dbService.insertRecord(q.collection, q.data);
      logger.stop(`${q.collection} -> ${JSON.stringify(q.data)}`);
      return res.status(200).send(insertedId);
    }
    return res.status(200).send(false);
  } catch (error) {
    logger.error('INS ERROR : ' + JSON.stringify(q.data));
    return res.status(200).send(false);
  }
});

// POST /insertRecordOnBackup
router.post('/insertRecordOnBackup', async (req, res) => {
  const q = req.body;
  try {
    if (q.collection && q.data) {
      const insertedId = await dbService.insertRecordOnBackup(q.collection, q.data);
      return res.status(200).send(insertedId);
    }
    return res.status(200).send([{ inserted: false }]);
  } catch (error) {
    return res.status(200).send({ inserted: false });
  }
});

// POST /upsertRecord
router.post('/upsertRecord', async (req, res) => {
  const q = req.body;
  try {
    if (q.collection && q.data) {
      const ret = await dbService.upsertRecord(q.collection, q.query, q.data);
      return res.status(200).send({ upserted: ret.ok === 1 });
    }
    return res.status(200).send({ upserted: false });
  } catch (error) {
    return res.status(200).send({ upserted: false });
  }
});

// POST /updateRecord
router.post('/updateRecord', async (req, res) => {
  const q = req.body;
  try {
    if (q.collection && q.data) {
      const ret = await dbService.updateOneRecord(q.collection, q.select, q.data);
      return res.status(200).send({ updated: Number(ret.nModified) === 1 });
    }
    return res.status(200).send({ updated: false });
  } catch (error) {
    return res.status(200).send({ updated: false });
  }
});

// POST /updateRecords
router.post('/updateRecords', async (req, res) => {
  const q = req.body;
  try {
    if (q.collection && q.data) {
      const ret = await dbService.updateRecords(q.collection, q.select, q.data);
      return res.status(200).send({ updated: ret.ok === 1 });
    }
    return res.status(200).send({ updated: false });
  } catch (error) {
    return res.status(200).send(error);
  }
});

// GET & POST /postdata (legacy device write to an arbitrary collection)
router.all('/postdata', async (req, res) => {
  const body = req.body || {};
  let collection = body.collection || (req.query && req.query.collection);
  let select = body.select || (req.query && req.query.select);
  let data = body.data || (req.query && req.query.data);

  // Fallback for field hardware posting bracket-notation form data without a
  // recognized Content-Type (body parser leaves req.body empty in that case).
  if (!(collection && select && data)) {
    const raw = await readRawBody(req);
    if (raw) {
      const parsed = parseBracketForm(raw);
      collection = collection || parsed.collection;
      select = select || parsed.select;
      data = data || parsed.data;
    }
  }

  // Normalize values that arrived as JSON strings.
  if (typeof select === 'string') {
    try {
      select = JSON.parse(select);
    } catch (e) {}
  }
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch (e) {}
  }

  if (collection && select && data) {
    if (dbService.preCheckEntryKey(select, ['idDevice'])) {
      const ret = await dbService.updateOneRecord(collection, select, data);
      return res.status(200).send(ret);
    }
  }
  return res.status(200).send(false);
});

// GET /getData
router.get('/getData', async (req, res) => {
  const q = req.query;
  if (dbService.preCheckEntryKey(q, ['idDevice'])) {
    const records = await dbService.getRecordsMap(q.tb || 'units', { idDevice: q.idDevice }, { _id: 0 }, 1, -1);
    return res.status(200).send(records[0] || {});
  }
  return res.status(200).send([]);
});

// POST /getrecords & /getrecordsMap
router.post(['/getrecords', '/getrecordsMap'], async (req, res) => {
  const q = req.body;
  if (!q || !q.collection) return res.status(200).send([]);

  const line = (q.query && q.query.line ? q.query.line : '').toUpperCase();
  if (q.query && q.query.line && unitsLines[line]) {
    q.query.unit = unitsLines[line].unit;
  }

  try {
    const records = await dbService.getRecordsMap(
      q.collection,
      q.query || {},
      q.projection || {},
      parseInt(q.limit, 10) || 0,
      q.sort || { _id: -1 },
    );
    return res.status(200).send(records);
  } catch (err) {
    console.error('getrecordsMap error:', err.message);
    return res.status(500).send({ error: 'Internal Server Error' });
  }
});

// ALL /getsingle
router.all('/getsingle', async (req, res) => {
  let q = req.method.toUpperCase() === 'POST' ? req.body : req.query;
  if (!q.c) return res.status(200).send({});

  let query = q.q || {};
  if (typeof query === 'string') {
    try {
      query = JSON.parse(query);
    } catch (e) {}
  }

  let projection = q.p || {};
  if (typeof projection === 'string') {
    try {
      projection = JSON.parse(projection);
    } catch (e) {}
  }

  const records = await dbService.getRecordsMap(q.c, query, projection, 1, q.sort || { _id: -1 });
  return res.status(200).send(records[0] || {});
});

// POST /aggMainAlerts
router.post('/aggMainAlerts', async (req, res) => {
  const db = dbService.getDb();
  if (!db || !req.body.query || !req.body.query.idDevice) return res.status(200).send([]);

  const collection = 'kvalues_' + String(req.body.query.idDevice).substring(2, 5);
  try {
    const rs = await db
      .collection(collection)
      .aggregate([
        { $match: req.body.query },
        { $sort: { _id: -1 } },
        { $limit: 1 },
        {
          $lookup: {
            from: 'alerts',
            localField: 'idDevice',
            foreignField: 'idDevice',
            as: 'alerts',
          },
        },
      ])
      .toArray();
    return res.status(200).send(rs);
  } catch (e) {
    return res.status(200).send([]);
  }
});

// POST /unitsettings
router.post('/unitsettings', async (req, res) => {
  const db = dbService.getDb();
  if (!db || !req.body.idDevice) return res.status(200).send([]);

  const collection = 'kvalues_' + String(req.body.idDevice).substring(2, 5);
  try {
    const rs = await db
      .collection(collection)
      .aggregate([
        { $match: { idDevice: String(req.body.idDevice) } },
        { $sort: { _id: -1 } },
        { $limit: 1 },
        {
          $lookup: {
            from: 'widgets',
            localField: 'idDevice',
            foreignField: 'idDevice',
            as: 'settings',
          },
        },
      ])
      .toArray();
    return res.status(200).send(rs);
  } catch (e) {
    return res.status(200).send([]);
  }
});

// POST /duplicateDoc
router.post('/duplicateDoc', async (req, res) => {
  const { collection, id } = req.body;
  if (collection && id) {
    const newId = await dbService.duplicateDoc(collection, id);
    return res.json({ success: Boolean(newId), id: newId });
  }
  return res.status(400).json({ error: 'collection and id required' });
});

// POST /distincts
router.post('/distincts', async (req, res) => {
  const { collection, field } = req.body;
  if (collection && field) {
    const results = await dbService.distincts(collection, field);
    return res.json(results);
  }
  return res.status(400).json({ error: 'collection and field required' });
});

// GET /kbcollections & /kbstats
router.get('/kbcollections', async (req, res) => {
  const collections = await dbService.getDBCollections();
  return res.json(collections);
});

router.get('/kbstats', async (req, res) => {
  const collectionName = req.query.collection || 'units';
  const stats = await dbService.getCollectionSize(collectionName);
  return res.json(stats);
});

module.exports = router;
