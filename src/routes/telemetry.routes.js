const express = require('express');
const chalk = require('chalk');
const Cryptr = require('cryptr');

const config = require('../config/env');
const dbService = require('../services/dbService');
const atomicTimeService = require('../services/atomicTimeService');
const pure = require('../utils/pure');
const { safeObjectId, objectIdFromDate, objectIdFromEpoch, getUnixTimeObjectId } = require('../utils/objectId');
const { getLimiterApiCurrent } = require('../middleware/rateLimiter');
const { getClientIp } = require('../middleware/ipFilter');

const router = express.Router();
const cryptr = new Cryptr(config.security.cryptrSecret);

const unitsLines = {
  B21: { unit: '110100001', cnt: 'CN1' },
  C11: { unit: '110100001', cnt: 'CN2' },
  X00: { unit: '110100002', cnt: 'CN1' },
  X01: { unit: '110100002', cnt: 'CN2' },
  B85: { unit: '110100003', cnt: 'CN1' },
  B31: { unit: '110100003', cnt: 'CN3' },
  B59: { unit: '110100004', cnt: 'CN1' },
  B51: { unit: '110100004', cnt: 'CN2' },
  B12: { unit: '110100005', cnt: 'CN1' },
  B13: { unit: '110100005', cnt: 'CN2' },
  B41: { unit: '110100006', cnt: 'CN1' },
  B42: { unit: '110100006', cnt: 'CN2' },
  B83: { unit: '110100007', cnt: 'CN1' },
  B84: { unit: '110100007', cnt: 'CN2' },
  B58: { unit: '110100008', cnt: 'CN1' },
  B56: { unit: '110100008', cnt: 'CN2' },
};

function formatEpochToTime(epochMs) {
  const a = new Date(epochMs);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const m = String(a.getMinutes()).padStart(2, '0');
  const s = String(a.getSeconds()).padStart(2, '0');
  return `${a.getDate()}-${months[a.getMonth()]}-${a.getFullYear()} ${a.getHours()}:${m}:${s}`;
}

async function getUnitsGrid(company) {
  if (!company) return [];
  const collection = 'kvalues_' + company;
  const rsunits = await dbService.getRecordsMapProm(
    'units',
    { company, enabled: true },
    { _id: 0, firmware: 0, deviceID: 0 },
    128,
    { idDevice: 1 },
  );

  for (let i = 0; i < rsunits.length; i++) {
    const records = await dbService.getRecordsMapProm(
      collection,
      { idDevice: rsunits[i].idDevice },
      {},
      1,
      -1,
    );
    const rs = records[0] || {};
    let lastValues = {};

    if (rs._id) {
      lastValues = { _id: rs._id, idTime: rs.idTime };
      if (Array.isArray(rs.reads)) {
        rs.reads.forEach((item) => {
          if (rsunits[i].defkey === item.k) {
            lastValues.key = parseFloat(item.v);
          }
          if (company === '016') {
            if (item.k === 'TC') lastValues.TC = parseFloat(item.v);
            if (item.k === 'HM') lastValues.HM = parseFloat(item.v);
          }
        });
      }
    } else {
      lastValues = { error: 'no records found!', action: 'enabled: false' };
    }
    rsunits[i].lastValues = lastValues;
  }
  return rsunits;
}

// GET /get-ip
router.get('/get-ip', (req, res) => {
  const ip = getClientIp(req);
  res.json({ ip });
});

// GET /valid
router.get('/valid', (req, res) => {
  res.json({ valid: true });
});

// GET /api/valuesByUnit
router.get('/api/valuesByUnit', async (req, res) => {
  const q = req.query;
  let sort = -1;

  if (req.headers.authorization !== config.security.apiAuth) {
    return res.status(200).send({ error: 'missing headers' });
  }

  try {
    if (!q.id) return res.status(200).send({ error: 'id required' });

    const unit = await dbService.getRecordsMapProm('units', { idDevice: q.id }, {}, 1, 1);
    if (!unit[0] || !unit[0].idDevice) {
      return res.status(200).send({ error: 'unit unknown' });
    }

    q.company = q.id.substring(2, 5);
    const reads = q.param
      ? { idTime: 1, reads: { $elemMatch: { k: q.param.toUpperCase() } }, _id: 0 }
      : { idTime: 1, reads: 1, _id: 0 };

    let query = { idDevice: q.id };
    if (q.gte) {
      const gteVal = isNaN(q.gte) ? objectIdFromDate(q.gte) : objectIdFromEpoch(q.gte);
      query._id = { $gte: safeObjectId(gteVal) };
      sort = 1;
    }
    if (q.lte) {
      const lteVal = isNaN(q.lte) ? objectIdFromDate(q.lte) : objectIdFromEpoch(q.lte);
      query._id = { ...query._id, $lte: safeObjectId(lteVal) };
    }

    const dbqr = await dbService.getRecordsMapProm(
      'kvalues_' + q.company,
      query,
      reads,
      parseInt(q.limit, 10) || 1,
      sort,
    );

    if (!dbqr || dbqr.length === 0 || !dbqr[0].reads) {
      return res.status(200).send([]);
    }

    const arr = dbqr[0].reads.map((a) => {
      const item = {};
      item[a.k] = a.v;
      return item;
    });
    arr.push({ epcTime: parseInt(new Date(dbqr[0].idTime).getTime() / 1000, 10) });
    arr.push({ time: dbqr[0].idTime });
    return res.status(200).send(arr);
  } catch (e) {
    console.error('valuesByUnit error:', e.message);
    return res.status(200).send({ error: 'general' });
  }
});

// GET /api/current
router.get('/api/current', async (req, res) => {
  const clientKey = getClientIp(req) || 'unknown';
  const limiter = getLimiterApiCurrent();

  try {
    const rlRes = await limiter.get(clientKey);
    if (rlRes !== null && rlRes.consumedPoints >= 5) {
      const retrySecs = Math.round((rlRes.msBeforeNext || 1000) / 1000) || 1;
      res.set('Retry-After', String(retrySecs));
      return res.status(429).json({
        error: 'too many failed requests',
        retryAfter: retrySecs,
        message: 'Endpoint blocked due to excessive failed authentication attempts',
      });
    }

    const auth = req.headers.authorization;
    const { apiAuth, apiAuthKey } = config.security;
    if (!auth || (auth !== apiAuthKey && auth !== apiAuth)) {
      await limiter.consume(clientKey);
      return res.status(200).send({ error: 'missing headers' });
    }

    const q = req.query;

    // ?c=<company>: current values of every enabled unit of the company
    if (q.c) {
      const company = String(q.c);
      const collection = 'kvalues_' + company;
      const units = await dbService.getRecordsMapProm(
        'units',
        { company, enabled: true },
        { _id: 0, idDevice: 1, idUnit: 1, defkey: 1 },
        128,
        { idDevice: 1 },
      );
      if (!units || units.length === 0) {
        return res.status(200).send({ error: 'no units found for company' });
      }

      const results = [];
      for (const unit of units) {
        try {
          const values = await dbService.getRecordsMapProm(
            collection,
            { idDevice: unit.idDevice },
            { idTime: 1, reads: 1, _id: 1 },
            1,
            -1,
          );
          if (values.length > 0 && values[0].reads) {
            const current = {
              idDevice: unit.idDevice,
              idUnit: unit.idUnit,
              time: values[0].idTime,
              epcTime: parseInt(new Date(values[0].idTime).getTime() / 1000, 10),
              values: {},
            };
            values[0].reads.forEach((item) => {
              const num = parseFloat(item.v);
              current.values[item.k] = Number.isNaN(num) ? item.v : Math.round(num * 10) / 10;
            });
            results.push(current);
          }
        } catch (e) {
          console.error(`/api/current values error for ${unit.idDevice}:`, e.message);
        }
      }

      // Successful auth: reset the failed-attempt counter for this client
      try {
        await limiter.delete(clientKey);
      } catch (e) {
        console.error('/api/current limiter reset error:', e.message);
      }
      return res.status(200).send(results);
    }

    if (!q.id) return res.status(200).send({ error: 'company code (c) or id required' });

    const company = q.id.substring(2, 5);
    const collection = 'kvalues_' + company;
    const records = await dbService.getRecordsMapProm(collection, { idDevice: q.id }, {}, 1, -1);
    if (!records || records.length === 0) {
      return res.status(200).send([]);
    }

    return res.status(200).send(records[0]);
  } catch (err) {
    console.error('/api/current error:', err.message);
    return res.status(500).json({ error: 'server error' });
  }
});

// GET & POST /api/unitsgrid
router.get('/api/unitsgrid', async (req, res) => {
  if (req.query.c) {
    const data = await getUnitsGrid(req.query.c);
    return res.status(200).send(data);
  }
  return res.status(200).send([]);
});

router.post('/api/unitsgrid', async (req, res) => {
  if (req.body.c) {
    const data = await getUnitsGrid(req.body.c);
    return res.status(200).send(data);
  }
  return res.status(200).send([]);
});

// GET /api/countersByOrder
router.get('/api/countersByOrder', async (req, res) => {
  await atomicTimeService.checkAtomic();

  if (req.headers.authorization !== config.security.apiAuth) {
    return res.status(200).send({ error: 'missing headers' });
  }

  const q = req.query;
  const projection = { field: 0, company: 0, idproduct: 0, TP1: 0, TP2: 0, TP3: 0 };

  try {
    const orderStart = await dbService.getRecordsMapProm('orders_010', { ref: q.ref }, projection, 1, 1);
    const orderLast = await dbService.getRecordsMapProm('orders_010', { ref: q.ref }, projection, 1, -1);

    const offset = atomicTimeService.getDST() ? 7200000 : 3600000;

    if (orderStart[0]) {
      q.unit = orderStart[0].unit;
      q.gte = getUnixTimeObjectId(orderStart[0]._id);
      q.lte = getUnixTimeObjectId(orderLast[0]._id);

      const part = {
        line: orderStart[0].line,
        status: orderLast[0].status,
        RCN: orderLast[0].RCN,
        num_items: orderStart[0].num_items,
        items_box: orderStart[0].items_box,
      };

      const collection = `kvalues_${orderStart[0].unit.substring(2, 5)}`;
      const query = { idDevice: orderStart[0].unit };

      if (q.debug !== undefined) {
        part.unit = q.unit;
        part.ref = q.ref;
        part.alias = orderStart[0].aliasref;
        part.SAPtime_StartUTC = orderStart[0].idTime;
        part.SAPtime_EndedUTC = orderLast[0].idTime;
        part.SAPstart_id = orderStart[0]._id;
        part.stObject = formatEpochToTime(1000 * getUnixTimeObjectId(orderStart[0]._id));
        part.dtnow = formatEpochToTime(Date.now());
        part.SAPended_id = orderLast[0]._id;
        part.DST = atomicTimeService.getDST();
      }

      query._id = { $gte: safeObjectId(objectIdFromEpoch(q.gte)) };
      const counterStart = (await dbService.getRecordsMapProm(collection, query, {}, 1, 1))[0];

      query._id = { $lte: safeObjectId(objectIdFromEpoch(q.lte)) };
      const counterEnd = (await dbService.getRecordsMapProm(collection, query, {}, 1, -1))[0];

      if (q.debug !== undefined) {
        part.SAPtime_Start = formatEpochToTime(1000 * q.gte + offset);
        part.start_idTime =
          counterStart && counterStart.idTime
            ? formatEpochToTime(Date.parse(counterStart.idTime) + offset)
            : formatEpochToTime(offset);
        part.ended_idTime =
          counterEnd && counterEnd.idTime
            ? formatEpochToTime(Date.parse(counterEnd.idTime) + offset)
            : formatEpochToTime(offset);

        part.start_idTimeUTC = counterStart ? counterStart.idTime : null;
        part.ended_idTimeUTC = counterEnd ? counterEnd.idTime : null;
        part.start_id = counterStart ? counterStart._id : null;
        part.ended_id = counterEnd ? counterEnd._id : null;
      }

      return res.status(200).send(part);
    } else {
      return res.status(200).send({ error: `the ref ${q.ref} doesn't exist in the database!` });
    }
  } catch (err) {
    console.error('countersByOrder error:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/read & ALL /api/_read
router.all('/api/_read', async (req, res) => {
  const q = req.body.unit !== undefined ? req.body : req.query;
  const limit = parseInt(q.limit, 10) || 1;
  if (!q.unit) return res.status(200).send({ error: true });

  const company = q.unit.substring(2, 5);
  const collection = 'kvalues_' + company;
  const reads =
    q.param === undefined
      ? { idTime: 1, reads: 1, _id: 0 }
      : { idTime: 1, reads: { $elemMatch: { k: q.param.toUpperCase() } }, _id: 0 };

  const query =
    q.a !== undefined && q.b !== undefined
      ? { idDevice: q.unit, _id: { $lte: safeObjectId(q.a), $gte: safeObjectId(q.b) } }
      : { idDevice: q.unit };

  const records = await dbService.getRecords(collection, query, reads, limit, -1);
  return res.status(200).send(records);
});

router.get('/api/read', async (req, res) => {
  const q = req.query;
  const limit = parseInt(q.limit, 10) || 1;
  const line = (q.line || '').toUpperCase();

  if (q.line && unitsLines[line]) {
    q.unit = unitsLines[line].unit;
    q.cnt = unitsLines[line].cnt || 'CN1';
  }

  if (!q.unit) return res.status(200).send({ error: true });

  const company = q.unit.substring(2, 5);
  const collection = 'kvalues_' + company;
  const reads =
    q.param === undefined
      ? { idTime: 1, reads: 1, _id: 0 }
      : { idTime: 1, reads: { $elemMatch: { k: q.param.toUpperCase() } }, _id: 0 };

  const query =
    q.a !== undefined && q.b !== undefined
      ? { idDevice: q.unit, _id: { $lte: safeObjectId(q.a), $gte: safeObjectId(q.b) } }
      : { idDevice: q.unit };

  const records = await dbService.getRecords(collection, query, reads, limit, -1);
  if (records[0]) {
    records[0] = { ...records[0], act: q.cnt };
  }
  return res.status(200).send(records);
});

// ALL /api/readcounters
router.all('/api/readcounters', async (req, res) => {
  const q = req.body.unit || req.body.line ? req.body : req.query;
  const line = (q.line || '').toUpperCase();

  if (q.line && unitsLines[line]) q.param = unitsLines[line].cnt || 'CN1';
  q.dataset = q.dataset || false;
  q.param = q.param || 'CN1';

  try {
    const cb = await dbService.readFromInterval(q);
    const speed = pure.countersToSpeed(cb, q.dataset);
    if (q.dataset === 'object') {
      const obj = [];
      if (speed.dataset) {
        speed.dataset.forEach((item) => obj.push({ k: parseInt(item[0], 10), v: item[1] }));
      }
      return res.status(200).send(obj);
    }
    return res.status(200).send(speed);
  } catch (err) {
    console.error('readcounters error:', err.message);
    return res.status(500).send({ error: err.message });
  }
});

// GET /api/readOrders
router.get('/api/readOrders', async (req, res) => {
  const q = req.body.unit || req.body.line ? req.body : req.query;
  const limit = parseInt(q.limit, 10) || parseInt(process.env.LIMIT_ORDERS, 10) || 512;
  const line = (q.line || '').toUpperCase();

  if (q.line && unitsLines[line]) q.unit = unitsLines[line].unit;
  if (!q.unit) return res.status(200).send([]);

  const company = q.unit.substring(2, 5);
  const collection = 'orders_' + company;
  const projection = { field: 0, company: 0, TP1: 0, TP2: 0, TP3: 0 };
  // Same filter as keebusAmazon.js: exact line, _id window only. No fallback
  // to older days — that misaligns SAP cleaning onto today's idle bars.
  const query = { line: q.line };

  if (q.gte && Number(q.gte) > 15e8) {
    query._id = { $gte: objectIdFromEpoch(q.gte) };
    if (q.lte !== undefined && Number(q.lte) !== 0 && Number(q.lte) > Number(q.gte)) {
      query._id = {
        $gte: objectIdFromEpoch(q.gte),
        $lte: objectIdFromEpoch(q.lte),
      };
    }
  }

  if (q.ref && q.ref !== 'all' && q.ref !== 'latest') query.ref = q.ref;
  if (q.ref === 'latest') {
    const latest = await dbService.getRecordsMapProm(collection, query, projection, 1, -1);
    if (latest[0] && latest[0].ref) query.ref = latest[0].ref;
  }

  console.log(chalk.blue('::: read order API, collection:' + collection), {
    line: query.line,
    ref: q.ref || null,
    limit,
  });

  const rs = await dbService.getRecordsMapProm(collection, query, projection, limit, -1);

  const dstVal = atomicTimeService.getDST() ? 1 : 0;
  for (let i = 0; i < rs.length; i++) {
    rs[i].localTime = formatEpochToTime(getUnixTimeObjectId(rs[i]._id) * 1000);
    rs[i].startedAt = formatEpochToTime(rs[i].time_start * 1000);
    rs[i].DST = dstVal;
    delete rs[i]._id;
  }
  return res.status(200).send(rs);
});

// GET /api/readOrdersUnit
router.get('/api/readOrdersUnit', async (req, res) => {
  const q = req.body.unit !== undefined ? req.body : req.query;
  const limit = parseInt(q.limit, 10) || 14400;
  if (!q.unit) return res.status(200).send([]);

  const company = q.unit.substring(2, 5);
  const collection = 'orders_' + company;
  const projection = { field: 0, company: 0, TP1: 0, TP2: 0, TP3: 0 };
  const query = { unit: q.unit };

  if (q.gte !== undefined && q.gte > 15e8) {
    query._id = { $gte: safeObjectId(objectIdFromEpoch(q.gte)) };
    if (q.lte !== undefined && q.lte > q.gte) {
      query._id = {
        $gte: safeObjectId(objectIdFromEpoch(q.gte)),
        $lte: safeObjectId(objectIdFromEpoch(q.lte)),
      };
    }
  }

  if (q.ref === 'latest') {
    const latest = await dbService.getRecordsMapProm(collection, { unit: q.unit }, projection, 1, -1);
    if (latest[0]) query.ref = latest[0].ref;
  } else if (q.ref !== 'all' && q.ref !== undefined) {
    query.ref = q.ref;
  }

  const rs = await dbService.getRecordsMapProm(collection, query, projection, limit, -1);
  for (let i = 0; i < rs.length; i++) {
    rs[i].localTime = formatEpochToTime(getUnixTimeObjectId(rs[i]._id) * 1000);
    rs[i].startedAt = formatEpochToTime(rs[i].time_start * 1000);
    delete rs[i]._id;
  }
  return res.status(200).send(rs);
});

// ALL /api/live
router.all('/api/live', async (req, res) => {
  const q = req.body.unit !== undefined ? req.body : req.query;
  const limit = parseInt(q.limit, 10) || 1;
  if (!q.unit) return res.status(200).send({ error: true });

  const company = q.unit.substring(2, 5);
  const collection = 'kvalues_' + company;
  const reads =
    q.param === undefined
      ? { idTime: 1, reads: 1, _id: 0 }
      : { idTime: 1, reads: { $elemMatch: { k: q.param.toUpperCase() } }, _id: 0 };

  const query =
    q.a !== undefined && q.b !== undefined
      ? { idDevice: q.unit, _id: { $lte: safeObjectId(q.a), $gte: safeObjectId(q.b) } }
      : { idDevice: q.unit };

  const rs = await dbService.getRecordsMapProm(collection, query, reads, limit, -1);
  return res.status(200).send(rs);
});

// ALL /apigraph
// e.g. https://keebus.pro/apigraph?line=B56&b=632151c0&a=6322a340
// or POST {"line":"B59","a":"6aba64d0","b":"6ab9d830","limit":3000,"seconds":true}
router.all('/apigraph', async (req, res) => {
  const q =
    req.body && (req.body.line !== undefined || req.body.idDevice !== undefined)
      ? req.body
      : req.query;

  // a/b may be sent as 8-char epoch hex; widen them to full ObjectIds.
  if (q.a && q.a.length < 9) q.a = q.a + '0000000000000000';
  if (q.b && q.b.length < 9) q.b = q.b + '0000000000000000';

  const line = String(q.line || '').toUpperCase();
  if (q.line && unitsLines[line]) {
    q.idDevice = unitsLines[line].unit;
    q.param = unitsLines[line].cnt || 'CN1';
  }

  if (q.idDevice === undefined || q.param === undefined) {
    return res.status(200).send({ avg: 0, dataset: [] });
  }

  const records = await dbService.getRecordbyParam(q);
  if (q.seconds && records && Array.isArray(records.dataset)) {
    for (let i = 0; i < records.dataset.length; i++) {
      records.dataset[i][0] = records.dataset[i][0] / 1000;
    }
  }
  return res.status(200).send(records);
});

// POST /getparamsrecs
router.post('/getparamsrecs', async (req, res) => {
  const q = req.body;
  if (q.idDevice !== undefined) {
    const records = await dbService.getRecordsParams(q);
    return res.status(200).send(records);
  }
  const now = Date.now();
  return res.status(200).send({
    dataset: [
      [now, 0],
      [now + 1000, 0],
      [now + 2000, 0],
    ],
  });
});

// GET /getDataAlert
router.get('/getDataAlert', async (req, res) => {
  const q = req.query;
  if (dbService.preCheckEntryKey(q, ['idDevice'])) {
    const selObj = { _id: 0 };
    if (q.fields) selObj[q.fields] = 1;
    const records = await dbService.getRecordsMapProm('units', { idDevice: q.idDevice }, selObj, 1, -1);
    return res.status(200).send(records[0] || {});
  }
  return res.status(200).send([]);
});

// POST /api/crypter
router.post('/api/crypter', (req, res) => {
  if (req.body.text) {
    return res.json({ encrypted: cryptr.encrypt(req.body.text) });
  }
  return res.status(400).json({ error: 'text required' });
});

module.exports = {
  router,
  getUnitsGrid,
  unitsLines,
};
