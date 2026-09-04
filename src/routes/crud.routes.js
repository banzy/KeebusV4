const express = require('express');
const chalk = require('chalk');
const dbService = require('../services/dbService');
const logger = require('../utils/logger');
const { unitsLines } = require('./telemetry.routes');

const router = express.Router();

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

// GET & POST /postdata
router.all('/postdata', async (req, res) => {
  let select = req.body.select || (req.query && req.query.select);
  let data = req.body.data || (req.query && req.query.data);
  let collection = req.body.collection || (req.query && req.query.collection);

  // If select was parsed as string or raw body was sent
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
