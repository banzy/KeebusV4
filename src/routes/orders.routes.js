const express = require('express');
const chalk = require('chalk');

const config = require('../config/env');
const dbService = require('../services/dbService');
const atomicTimeService = require('../services/atomicTimeService');
const intelligenceService = require('../services/intelligenceService');
const logger = require('../utils/logger');
const { safeObjectId, objectIdFromEpoch } = require('../utils/objectId');
const { unitsLines } = require('./telemetry.routes');

const router = express.Router();
let ordersPool = [];

// POST /api/orders & /api/orders_test
router.post(['/api/orders', '/api/orders_test'], async (req, res) => {
  const ts = Math.floor(Date.now() / 1000);
  const q = req.body;
  const error = { error: true };

  logger.order(q);

  if (!isNaN(Date.parse(q.time_start))) {
    q.time_start = parseInt(Date.parse(q.time_start) / 1000, 10);
  }
  q.time_start = q.time_start - (atomicTimeService.getDST() ? 7200 : 3600);

  if (q.unit !== undefined) {
    q.company = q.unit.substring(2, 5);
    const collection = 'kvalues_' + q.company;
    const idUnit = q.unit || '110100001';

    ordersPool = ordersPool.filter((item) => item.unit !== idUnit);
    ordersPool.push({
      unit: idUnit,
      time_start: q.time_start || ts,
      ref: q.ref || 0,
    });

    const reads =
      q.param === undefined
        ? { idTime: 1, reads: 1, _id: 0 }
        : { idTime: 1, reads: { $elemMatch: { k: q.param.toUpperCase() } }, _id: 0 };

    console.log(chalk.blue.cyan('Call to ORDERS API'));
    const records = await dbService.getRecordsMapProm(collection, { idDevice: idUnit }, reads, 1, -1);
    const rs = records[0];

    const wanted = ['CN1', 'CN2', 'CN3', 'KW0'];
    const final = { unit: idUnit, ref: q.ref || '0' };
    if (q.aliasref !== undefined) final.aliasref = q.aliasref;

    const main = [];
    if (rs && rs.reads) {
      let temp = {};
      rs.reads.forEach((item) => {
        if (wanted.includes(item.k)) temp[item.k] = item.v;
      });
      temp.time = Math.floor(new Date(rs.idTime).getTime() / 1000);
      main.push(temp);

      temp = {};
      rs.reads.forEach((item) => {
        if (wanted.includes(item.k)) temp[item.k] = item.v;
      });
      temp.time = Math.floor(new Date(rs.idTime).getTime() / 1000);
      main.push(temp);
      final.idTime = rs.idTime;

      wanted.forEach((item) => {
        let kitem = item;
        if (item.includes('CN')) {
          kitem = `R${item}`;
          if (main[1] && main[1][item] !== undefined) final[item] = main[1][item];
        }
        if (main[1] && main[1][item] !== undefined) {
          final[kitem] = main[1][item] - ((main[0] && main[0][item]) || main[1][item]);
        }
        if (item === 'KW0') {
          final['RWH0'] = final[kitem];
          final['WH0'] = main[1] ? main[1][item] : 0;
          delete final['KW0'];
        }
      });

      final['TMR'] = (main[1] ? main[1]['time'] : 0) - ((main[0] && main[0]['time']) || (main[1] ? main[1]['time'] : 0));
      wanted.forEach((item) => {
        if (item.includes('CN')) {
          const ind = item.substring(2, 3);
          if (final[`RCN${ind}`] !== undefined) {
            final[`EP${ind}`] = 0;
            final[`TP${ind}`] =
              Math.round(((60 * final[`RCN${ind}`]) / (final['TMR'] || 1)) * 100) / 100;
            if (q[`tops_${ind}`] !== undefined) {
              final[`DTS${ind}`] = parseFloat((final[`TP${ind}`] / q[`tops_${ind}`]).toFixed(2));
            }
          }
        }
      });

      const valsArr = ['CN1', 'CN2', 'RCN1', 'RCN2', 'RCN3'];
      valsArr.forEach((v) => {
        if (final[v] !== undefined) q[v] = final[v];
      });

      if (q['tops_1'] !== undefined) q['tops_1'] = parseInt(q['tops_1'], 10);
      if (final['TP1'] !== undefined) q['TP1'] = parseFloat(final['TP1']);
      if (final['TP2'] !== undefined) q['TP2'] = parseFloat(final['TP2']);
      if (final['TP3'] !== undefined) q['TP3'] = parseFloat(final['TP3']);

      q['items_box'] = parseInt(q['items_box'], 10) || 0;
      q['num_items'] = parseInt(q['num_items'], 10) || 0;

      const now = new Date();
      q['idTime'] = now.toISOString();
      q['tmsNow'] = Date.now();

      const db = dbService.getDb();
      if (db) {
        db.collection('orders_' + q.company).insertOne(q)
          .then(() => {
            console.log(chalk.yellow(`unit ${idUnit}: stored with _id: ${q._id}`));
            intelligenceService.processIntelligenceRecord('processSapOrder', q);
          })
          .catch((err) => console.error('insert order error:', err.message));
      }

      return res.status(200).send(final);
    } else {
      return res.status(200).send({ error: 'unknown unit' });
    }
  } else {
    return res.status(200).send(error);
  }
});

// POST /api/_ordersLine
router.post('/api/_ordersLine', (req, res) => {
  const q = req.body;
  console.log(chalk.red('Call to :::ORDERSLINE B::: line API'));

  const error = {
    line: q.line || null,
    time_start: q.time_start,
    error: true,
    bad_token: true,
  };
  const resp = req.headers.token === config.security.tokenChovi ? q : error;
  if (resp.error) {
    logger.error(JSON.stringify(error));
  } else {
    resp.token = true;
  }
  return res.status(200).send(resp);
});

// POST /api/ordersLine  (Chovi SAP — persists into orders_010)
router.post('/api/ordersLine', async (req, res) => {
  const ts = Math.floor(Date.now() / 1000);
  const q = req.body;
  const error = { line: q.line || null, time_start: q.time_start, error: true };

  logger.order(q);

  if (!isNaN(Date.parse(q.time_start))) {
    q.time_start = parseInt(Date.parse(q.time_start) / 1000, 10);
  }
  q.time_start = q.time_start - (atomicTimeService.getDST() ? 7200 : 3600);

  const lineUpper = (q.line || '').toUpperCase();
  if (q.line && req.headers.token === config.security.tokenChovi && unitsLines[lineUpper]) {
    const wcnt = unitsLines[lineUpper].cnt;
    q.unit = unitsLines[lineUpper].unit;
    q.company = q.unit.substring(2, 5);
    const collection = 'kvalues_' + q.company;

    ordersPool = ordersPool.filter((item) => item.unit !== q.unit);
    ordersPool.push({
      unit: q.unit,
      time_start: q.time_start || ts,
      ref: q.ref || 0,
    });

    const reads =
      q.param === undefined
        ? { idTime: 1, reads: 1, _id: 0 }
        : { idTime: 1, reads: { $elemMatch: { k: q.param.toUpperCase() } }, _id: 0 };

    const records = await dbService.getRecordsMapProm(collection, { idDevice: q.unit }, reads, 1, -1);
    const rs = records[0];

    const recordsStart = await dbService.getRecordsMapProm(
      collection,
      { idDevice: q.unit, _id: { $gte: safeObjectId(objectIdFromEpoch(q.time_start)) } },
      reads,
      1,
      1,
    );
    const rsstart = recordsStart[0];

    const wanted = ['CN1', 'CN2', 'CN3', 'KW0'];
    const readsEnd = {};
    (rs && Array.isArray(rs.reads) ? rs.reads : []).forEach((item) => {
      if (wanted.includes(item.k)) readsEnd[item.k] = item.v;
    });
    const readsStart = {};
    (rsstart && Array.isArray(rsstart.reads) ? rsstart.reads : []).forEach((item) => {
      if (wanted.includes(item.k)) readsStart[item.k] = item.v;
    });

    const response = { line: q.line, unit: q.unit };
    response.ref = q.ref !== undefined ? q.ref : '0';
    response.status = q.status;
    if (q.aliasref !== undefined) response.aliasref = q.aliasref;

    if (rs && rs.reads) {
      response.tstart = new Date(q.time_start * 1000).toISOString();

      q.tops_2 = q.tops_2 && parseInt(q.tops_2, 10);
      q.items_box = parseInt(q.items_box, 10);
      q.num_items = parseInt(q.num_items, 10);

      const now = new Date();
      q.idTime = response.tmsNow = now.toISOString();
      q.tmsNow = Date.now();

      response.TMR = parseInt((q.tmsNow - q.time_start * 1000) / 1000, 10);
      response.RCN = q.RCN = (readsEnd[wcnt] || 0) - (readsStart[wcnt] || 0);
      const minutes = parseInt(response.TMR / 60, 10) || 1;
      response.TP = Math.round((100 * response.RCN) / minutes) / 100;

      const db = dbService.getDb();
      if (db) {
        db.collection('orders_' + q.company)
          .insertOne(q)
          .then((result) => {
            console.log(chalk.yellow(`::: ${q.line} ${q.unit} ${result.insertedId}`));
            intelligenceService.processIntelligenceRecord('processSapOrder', q);
          })
          .catch((err) => console.error('insert orderLine error:', err.message));
      }

      return res.status(200).send(response);
    }

    error.desc = 'unknown line';
    return res.status(200).send(error);
  }

  return res.status(200).send(error);
});

module.exports = {
  router,
  getOrdersPool: () => ordersPool,
};
