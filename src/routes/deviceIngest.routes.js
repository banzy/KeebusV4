const express = require('express');
const chalk = require('chalk');
const { getDb, getBackupDb } = require('../config/database');
const { getIO } = require('../sockets');
const pushoverService = require('../services/pushoverService');

const router = express.Router();
let requestCounter = 0;

function timeConverter(dateInput) {
  const a = new Date(dateInput || Date.now());
  const m = String(a.getMinutes()).padStart(2, '0');
  const s = String(a.getSeconds()).padStart(2, '0');
  return `${a.getHours()}:${m}:${s}`;
}

// GET /delay?t=2000
router.get('/delay', (req, res) => {
  let ms = Number(req.query.t);
  ms = ms > 5000 || isNaN(ms) || ms < 0 ? 500 : Math.round(ms);
  setTimeout(() => {
    res.status(200).json({ delay: ms });
  }, ms);
});

// POST /keep-alive (legacy device liveness ping)
router.post('/keep-alive', (req, res) => {
  res.sendStatus(200);
});

// ALL /request (POST and GET IoT device telemetry ingestion)
router.all('/request', async (req, res) => {
  const method = req.method.toUpperCase();
  if (method !== 'POST' && method !== 'GET') {
    return res.status(403).json({ 403: 'forbidden' });
  }

  const mainDb = getDb();
  if (!mainDb) {
    console.error(chalk.red('[dbwriter] Main database is not connected'));
    return res.status(503).json({ error: 'Database unavailable' });
  }

  // Parse parameters from POST body or GET query
  const q = req.body && req.body.idDevice !== undefined ? req.body : req.query;

  if (!q || q.idDevice === undefined) {
    console.warn(chalk.yellow('[dbwriter] /request received without idDevice'));
    return res.status(200).send([]);
  }

  const idDevice = String(q.idDevice).trim();
  console.log('----------------------------------------');
  console.log(`${timeConverter(new Date())} > Device ID: ${idDevice}`);

  try {
    const backupDb = getBackupDb();
    let widget = await mainDb.collection('widgets').findOne({ idDevice });

    const values = [];
    let eventRec = null;
    let eventThr = null;

    if (widget) {
      for (const key of Object.keys(q)) {
        // Event processing
        if (key.toUpperCase() === 'EVENT' && q[key] !== '') {
          eventRec = String(q[key]);
          if (!eventRec.toLowerCase().includes('eep')) {
            const thrEvent = eventRec.split('_');
            eventRec = thrEvent[0];
            if (thrEvent[1] !== undefined) {
              eventThr = thrEvent[1];
            }
          }

          if (widget[eventRec] !== undefined) {
            widget[eventRec].eventValue = q[eventRec];
            console.log(
              chalk.bgRed(
                `  --->>  EVENT ${eventRec} ${widget[eventRec].name || ''}: ${widget[eventRec].eventValue}`
              )
            );
          }
        }

        // Telemetry keys processing
        const upperKey = key.toUpperCase();
        if (
          key !== 'idDevice' &&
          upperKey !== 'EVENT' &&
          upperKey !== 'TS' &&
          upperKey !== 'BFR'
        ) {
          if (widget[key] !== undefined) {
            if (!widget[key].disabled) {
              values.push({ v: q[key], k: key });
            }
          } else {
            // Auto-provision new key descriptor for this device widget
            const newKeyDescriptor = {
              idKey: key.substring(0, 2),
              name: key,
              units: '',
              type: 'knob',
              scale: 100,
              color: '#f92a4d',
              min: 0,
              max: 5000,
            };
            await mainDb
              .collection('widgets')
              .updateOne({ idDevice }, { $set: { [key]: newKeyDescriptor } });

            if (backupDb) {
              await backupDb
                .collection('widgets')
                .updateOne({ idDevice }, { $set: { [key]: newKeyDescriptor } })
                .catch((e) => console.warn('Backup widget update warning:', e.message));
            }
            values.push({ v: q[key], k: key });
          }
        } else if (upperKey === 'BFR') {
          // Buffered reads handling
          try {
            const decoded = decodeURIComponent(q[key]).replace(/'/g, '"');
            const parsedBuffer = JSON.parse(decoded);
            console.log(chalk.gray('[dbwriter] Parsed buffer (BFR):'), parsedBuffer);
          } catch (bfrErr) {
            console.warn('[dbwriter] Failed to parse BFR parameter:', bfrErr.message);
          }
        }
      }

      // Persist telemetry record into dynamic kvalues_ collection
      const collectionName = 'kvalues_' + idDevice.substring(2, 5);
      const telemetryDoc = {
        idDevice,
        reads: values,
        idTime: new Date(),
      };

      const insertResult = await mainDb
        .collection(collectionName)
        .insertOne(telemetryDoc);

      if (backupDb) {
        await backupDb
          .collection(collectionName)
          .insertOne({ ...telemetryDoc, _id: insertResult.insertedId })
          .catch((e) => console.warn('Backup kvalues insert warning:', e.message));
      }

      requestCounter++;

      // Realtime event emission via Socket.IO
      if (eventRec !== null) {
        const io = getIO();
        if (io) {
          io.emit('events', {
            idDevice,
            event: eventRec,
            eventThr,
          });
        }
      }

      console.log(
        chalk.cyan(
          `#${requestCounter}: Stored ${values.length} reads in ${collectionName} with _id: ${insertResult.insertedId}`
        )
      );

      return res.status(200).json({
        success: true,
        idDevice,
        collection: collectionName,
        id: insertResult.insertedId,
        storedReads: values.length,
      });
    } else {
      // Widget not found -> auto-register device
      console.log(chalk.red(`idDevice ${idDevice} not found in widgets. Auto-registering...`));

      const newWidget = {
        idDevice,
        deviceID: 0,
      };

      for (const index of Object.keys(q)) {
        if (index !== 'idDevice') {
          const lower = index.toLowerCase();
          if (lower !== 'event' && lower !== 'ts' && lower !== 'bfr') {
            newWidget[index] = {
              idKey: index.substring(0, 2),
              name: index,
              units: '',
              type: 'knob',
              scale: 1000,
              color: '#36414f',
              min: 0,
              max: 50000,
            };
            values.push({ v: q[index], k: index });
          }
        }
      }

      await mainDb.collection('widgets').insertOne(newWidget);
      if (backupDb) {
        await backupDb
          .collection('widgets')
          .insertOne({ ...newWidget })
          .catch((e) => console.warn('Backup widget insert warning:', e.message));
      }

      // Also record the incoming reads
      const collectionName = 'kvalues_' + idDevice.substring(2, 5);
      const telemetryDoc = {
        idDevice,
        reads: values,
        idTime: new Date(),
      };

      const insertResult = await mainDb
        .collection(collectionName)
        .insertOne(telemetryDoc);

      if (backupDb) {
        await backupDb
          .collection(collectionName)
          .insertOne({ ...telemetryDoc, _id: insertResult.insertedId })
          .catch((e) => console.warn('Backup kvalues insert warning:', e.message));
      }

      return res.status(200).json({
        success: true,
        message: 'Device auto-registered and reads stored',
        idDevice,
        id: insertResult.insertedId,
      });
    }
  } catch (err) {
    console.error(chalk.red('[dbwriter] Error processing /request:'), err.message);
    return res.status(500).json({ error: true, message: err.message });
  }
});

module.exports = router;
