/* > --------------------- Keebus dbwriterAWS (V4 stack) ---------------------
 * Standalone device-ingestion worker: HTTP + UDP intake, alert engine
 * (email / SMS / pushover / telegram), and SAP incident creation.
 *
 * Modernized to the V4 stack:
 *   - reuses src/config (env, database, kvStore) and src/utils/objectId
 *   - socket.io v4 server (was v2 `.listen()`); outbound client to keebusAmazon.js
 *     stays on socket.io-client v2 until that V3 server is upgraded too
 *   - mongodb v5 driver, async/await (was v3 callbacks + ObjectID)
 *   - Mongo-backed KV store instead of Redis (DST now shared with the API server)
 *   - axios instead of the deprecated `request` library
 *   - secrets sourced from config/env instead of hardcoded literals
 * ------------------------------------------------------------------------- */

const express = require('express');
const dgram = require('dgram');
const fs = require('fs');
const chalk = require('chalk');
const compression = require('compression');
const axios = require('axios');
const { Server } = require('socket.io');
const ioClient = require('socket.io-client'); // v2 client — keebusAmazon.js (V3) is still a socket.io v2 server
const Pushover = require('node-pushover');

const config = require('./src/config/env');
const { initDatabase, getDb, closeDatabase } = require('./src/config/database');
const kv = require('./src/config/kvStore');
const { safeObjectId, objectIdFromEpoch } = require('./src/utils/objectId');
const emailService = require('./src/services/emailService');

// Dedicated intake port so the worker never collides with the API server's
// PORT when both run on the same host. Falls back to the shared config port.
const PORT = parseInt(process.env.DBWRITER_PORT, 10) || config.server.port; // default 50651
const emailFrom = process.env.EMAIL_FROM || 'info@keebus.com';
const ALERT_DUPLICATE_WINDOW_MINUTES = 60;
const RESTART_ALERT = config.telegram.restartAlert;
const SHOW_REQUEST_QUERY = false;
const IMPORT_LIMIT = 8192 * 16; // 131072
const UDP_ENABLED = true;
const UDP_ACK = true;

const CHVHOST = config.sap.chvHost;
const CHVAUTH = config.sap.chvAuth;

// Legacy SMS gateway (Clickatell). Left in place for parity; unused unless a
// unit's alert "ways" enables SMS delivery.
const clickatellHttpStr =
  'http://api.clickatell.com/http/sendmsg?user=keebus&password=testpassword001&api_id=3617778';

const pushobj = new Pushover({
  token: config.pushover.token,
  user: config.pushover.user,
});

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

// Runtime handles wired up in start()
let db_MAIN = null;
let connMongodb_MAIN = false;
let io = null;
let socketAmazon = null;
let serverUDP = null;
let numRequest = 0;

const app = express();
app.use(compression());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

console.log('port:', PORT);

const tools = {
  is_valid_email(email) {
    return /^.+@.+\..+$/.test(email);
  },
  timeConverter(tm) {
    const a = new Date(tm);
    let m = a.getMinutes();
    let s = a.getSeconds();
    if (m < 10) m = '0' + m;
    if (s < 10) s = '0' + s;
    return a.getHours() + ':' + m + ':' + s;
  },
};

const main = {
  IsJsonString(str) {
    try {
      JSON.parse(str);
    } catch (e) {
      return false;
    }
    return true;
  },
  sortObjectsbyKey(arrObjs, k = 'name', asc = true) {
    asc
      ? arrObjs.sort((a, b) => (a[k] >= b[k] ? 1 : -1))
      : arrObjs.sort((a, b) => (a[k] < b[k] ? 1 : -1));
  },
  async getRecordsMapProm(
    collection,
    query = {},
    project = {},
    limit = 1,
    sort = 1,
  ) {
    if (sort === 1) sort = { _id: 1 };
    else if (sort === -1 || sort === '') sort = { _id: -1 };
    try {
      return await db_MAIN
        .collection(collection)
        .find(query)
        .project(project)
        .sort(sort)
        .limit(limit)
        .toArray();
    } catch (e) {
      console.log(chalk.red('getRecordsMapProm error:', e.message));
      return [];
    }
  },
  callAction(query, wd, thr, readsOnEvt = {}) {
    const toRemove = ['idDevice', 'event', 'TS'];

    const fullreads = Object.entries(readsOnEvt).reduce((acc, elm) => {
      const [k, v] = elm;
      if (!toRemove.includes(k)) {
        acc[k] = v;
      }
      return acc;
    }, {});

    const aggrAction = async (db) => {
      console.log('callAction key', query.key);

      let res = await db
        .collection('alerts')
        .aggregate([
          { $match: query },
          {
            $lookup: {
              from: 'units',
              localField: 'idDevice',
              foreignField: 'idDevice',
              as: 'aggresult',
            },
          },
        ])
        .toArray();

      if (
        typeof res === 'object' &&
        Object.keys(res).length > 0 &&
        res[0].enabled == 1
      ) {
        res = res[0];
        const ways =
          typeof res.aggresult[0].unitways === 'string'
            ? res.aggresult[0].unitways
            : '101';

        let sendAlert = true;
        const t = new Date();
        if (res.time !== undefined) {
          const time = res.time[0];

          if (
            time.daysWeek !== undefined &&
            time.daysWeek.substr(t.getDay(), 1) == 0
          )
            sendAlert = false;
          if (time.from !== undefined && time.to !== undefined) {
            let offsetTime = 0;
            if (res.aggresult[0].offsetTime !== undefined)
              offsetTime = res.aggresult[0].offsetTime;
            const ht = t.getHours() * 60 + t.getMinutes();
            console.log(ht + ' ' + time.from + ' -> ' + time.to);
            time.from = parseInt(time.from);
            time.to = parseInt(time.to);
            if (time.to > time.from) {
              if (ht < time.from || ht > time.to) sendAlert = false;
            } else {
              if (ht < time.from && ht > time.to) sendAlert = false;
            }
            if (time.to == time.from) sendAlert = false;
          }
        }
        const comm = res.aggresult[0].comm;
        console.log(
          'DEBUG ALERT CONFIG: sendAlert:',
          sendAlert,
          'ways:',
          ways,
          'comm exists:',
          comm !== undefined,
        );
        if (comm !== undefined) {
          console.log('DEBUG COMM:', JSON.stringify(comm));
        }
        // Calculate current value and setpoint (needed for duplicate check and alert sending)
        let cval = null;
        let setpoint = null;
        if (sendAlert && ways != '000' && comm !== undefined) {
          cval = (wd.eventValue / wd.scale).toFixed(1);

          // Handle digital inputs
          if (wd.name.toUpperCase() == 'DI') {
            let digital = parseInt(wd.eventValue);
            if (digital > 15 || digital < 0) digital = 0;
            digital = 15 - digital;
            let bin = digital.toString(2);
            cval = '0'.repeat(4).substr(bin.length) + bin;
          }

          if (thr === 'H' && wd.max !== undefined) {
            setpoint = (wd.max / wd.scale).toFixed(1);
          } else if (thr === 'L' && wd.min !== undefined) {
            setpoint = (wd.min / wd.scale).toFixed(1);
          } else if (thr === 'D' && wd.diff !== undefined) {
            setpoint = (wd.diff / wd.scale).toFixed(1);
          } else if (thr === 'D') {
            setpoint = 'D';
          }
        }
        // Check for duplicate alerts within the time window
        if (sendAlert && ways != '000' && comm !== undefined && cval !== null) {
          try {
            const lastEvent = await db
              .collection('events')
              .find({
                idDevice: query.idDevice,
                msg: res.comment,
              })
              .sort({ idTime: -1 })
              .limit(1)
              .toArray();

            if (lastEvent.length > 0 && lastEvent[0].idTime) {
              const timeDiff = Date.now() - lastEvent[0].idTime.getTime();
              const minutesDiff = timeDiff / 60000;
              const lastValue = lastEvent[0].reads?.[0]?.v;
              const lastSetpoint = lastEvent[0].setpoint;

              if (
                minutesDiff < ALERT_DUPLICATE_WINDOW_MINUTES &&
                String(lastValue) === String(cval) &&
                String(lastSetpoint) === String(setpoint)
              ) {
                sendAlert = false;
                console.log(
                  chalk.bgYellow.black(
                    `Duplicate alert suppressed: value=${cval}, setpoint=${setpoint}, last sent ${Math.round(
                      minutesDiff,
                    )} min ago`,
                  ),
                );
              }
            }
          } catch (err) {
            console.log(chalk.red('Error checking duplicates:', err.message));
          }
        }
        if (sendAlert && ways != '000' && comm !== undefined && cval !== null) {
          console.log(chalk.bgYellow.black('Ways: ' + ways));

          const subject =
            'Keebus alert - ' + res.aggresult[0].idUnit + ' v: ' + cval;
          const mess = {
            H: 'Upper threshold exceeded',
            L: 'Lower threshold exceeded',
            D: 'Differential value exceeded',
          };
          let textMsg =
            'Unit: ' +
            res.aggresult[0].idUnit +
            '\r\n' +
            res.comment +
            '\r\n' +
            wd.name +
            ': ' +
            cval +
            wd.units;
          if (thr !== null && thr !== undefined) textMsg += '\r\n' + mess[thr];
          let textMsgHTML =
            'Unit: ' +
            res.aggresult[0].idUnit +
            '<br/><br/>' +
            res.comment +
            '<br/><br/>' +
            wd.name +
            ': ' +
            cval +
            wd.units;
          if (thr !== null && thr !== undefined)
            textMsgHTML += '<br/>' + mess[thr];

          const sendTo = comm[0].email.toString();

          console.log(
            'DEBUG EMAIL: sendTo:',
            sendTo,
            'isValid:',
            tools.is_valid_email(sendTo),
            'ways[0]:',
            ways.substr(0, 1),
          );

          if (ways.substr(0, 1) === '1' && tools.is_valid_email(sendTo)) {
            emailService
              .sendEmail({
                from: emailFrom,
                to: sendTo,
                subject: subject || 'email test',
                text: textMsg || 'Test txt OK',
                html: textMsgHTML || '<h4>Test html email OK!</h4>',
              })
              .then((info) =>
                console.log(
                  chalk.yellow('Message sent:', info && info.messageId),
                ),
              )
              .catch((err) => console.log('Error occurred. ' + err.message));
          }

          comm[1].sms = comm[1].sms.toString();
          if (ways.substr(1, 1) === '1' && comm[1].sms.length > 8) {
            const smsUrl =
              clickatellHttpStr +
              '&to=' +
              comm[1].sms +
              '&text=Keebus Alert \r\n' +
              textMsg;
            axios
              .get(smsUrl)
              .then((r) => console.log(chalk.yellow(' SMS sent as ' + r.data)))
              .catch((e) => console.log(chalk.red('SMS error', e.message)));
          }
          if (
            ways.substr(2, 1) === '1' &&
            comm[2].pushover[1].user.length > 8
          ) {
            const push = new Pushover({
              token: comm[2].pushover[0].token,
              user: comm[2].pushover[1].user,
            });
            push.send(subject, textMsg, (err) => {
              if (err) console.log(err.stack || err);
              else
                console.log(
                  chalk.yellow(
                    'Push message sent to: ' + comm[2].pushover[1].user,
                  ),
                );
            });
          }

          if (comm[3].telegram && ways.substr(3, 1) === '1') {
            axios
              .post('https://keebus.pro/sendTelegram', {
                id: comm[3].telegram,
                msg: 'Keebus Alert \r\n' + textMsg,
              })
              .then(() =>
                console.log(
                  chalk.yellow('Telegram message sent to: ' + comm[3].telegram),
                ),
              )
              .catch((err) => console.log('error telegram', err.message));
          }

          console.log('ALERT COMMUNICATED!!! to: ' + query.idDevice);
          const evtObj = {
            idDevice: query.idDevice,
            reads: [{ v: cval, k: query.key }],
            fullreads: fullreads,
            idTime: new Date(),
            ways: ways,
            msg: res.comment,
            unit: wd.units,
            setpoint: setpoint,
          };

          main.insertRecord(db_MAIN, 'events', evtObj, (e) =>
            console.log('INS', e),
          );
          if (io)
            io.emit(query.idDevice, {
              ways: ways,
              subject: subject,
              textMsg: textMsg,
            }); // socket emit for alert to unit
        } else {
          console.log(
            chalk.bgYellow.black(
              'No matched conditions for sending alert or missing fields for delivering!',
            ),
          );
        }
      } else {
        console.log(
          chalk.red(
            ':::::::::::::::::: > no matching conditions for sending alarm.',
          ),
        );
      }
    };
    aggrAction(db_MAIN).catch((e) =>
      console.log(chalk.red('callAction error:', e.message)),
    );
  },
  async syncDB(source, target, cb) {
    try {
      const collInfos = await source.listCollections().toArray();
      const notSync = ['orders_010'];
      for (const c of collInfos) {
        const collection = c.name;
        if (notSync.includes(collection)) continue;
        const targetId = await new Promise((r) =>
          main.lastIDs(target, collection, r),
        );
        const obj =
          targetId !== false
            ? { query: { _id: { $gt: safeObjectId(targetId) } } }
            : { query: {} };
        const rs = await new Promise((r) =>
          main.getRecords(source, collection, obj, r),
        );
        console.log(
          chalk.greenBright(`Sync records on ${collection}: ${rs.length}`),
        );
        main.sortObjectsbyKey(rs, '_id');
        for (const record of rs) {
          await new Promise((r) =>
            main.insertRecord(target, collection, record, r),
          );
        }
      }
      if (cb) cb(true);
    } catch (e) {
      console.log(chalk.red('syncDB error:', e.message));
      if (cb) cb(false);
    }
  },
  async lastIDs(dbo, collection, cb) {
    try {
      const rs = await dbo
        .collection(collection)
        .find({})
        .sort({ _id: -1 })
        .limit(1)
        .toArray();
      cb(rs[0] !== undefined ? rs[0]._id : false);
    } catch (e) {
      cb(false);
    }
  },
  async insertRecord(dbo, collection, obj, cb) {
    try {
      if (obj._id !== undefined) obj._id = safeObjectId(obj._id);
      if (obj.idTime !== undefined) obj.idTime = new Date(obj.idTime);
      const result = await dbo.collection(collection).insertOne(obj);
      console.log(
        chalk.yellow('Document in: ' + collection + ' : ' + result.insertedId),
      );
      if (cb) cb(result.insertedId);
      return result.insertedId;
    } catch (e) {
      console.log('insertRecord failed!', e.message);
      if (cb) cb(false);
      return false;
    }
  },
  async getRecords(dbo, collection, obj, cb) {
    try {
      const res = await dbo
        .collection(collection)
        .find(obj.query || {})
        .project(obj.project || {})
        .sort(obj.sort || { _id: -1 })
        .limit(obj.limit || IMPORT_LIMIT)
        .toArray();
      if (cb) cb(res);
      return res;
    } catch (e) {
      console.log(chalk.red('getRecords error:', e.message));
      if (cb) cb([]);
      return [];
    }
  },
  async updateOneRecord(collection, select, set) {
    try {
      await db_MAIN.collection(collection).updateOne(select, { $set: set });
      console.log(chalk.yellow('Document UPDATED in ' + collection));
    } catch (e) {
      console.log('updateOneRecord failed!', e.message);
    }
  },
  preCheckEntryKey(obj, keys) {
    let res = 0;
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      if (obj.hasOwnProperty(key)) {
        if (('' + obj[key]).length < 2) res++; // minimum length for keys should be 3
      } else {
        res++;
      }
    }
    return res === 0;
  },
  pushMsg(title, msg) {
    pushobj.send(title, msg, function (err, res) {
      err
        ? console.log(err)
        : console.log(res.status == 1 ? 'Server rebooted!' : res.status);
    });
  },
  UDPcode: {
    A: 'idDevice',
    B: 'IL0',
    C: 'IL1',
    D: 'IL2',
    E: 'IL3',
    F: 'PW0',
    G: 'PW1',
    H: 'PW2',
    I: 'PW3',
    J: 'PR0',
    K: 'PR1',
    L: 'PR2',
    M: 'PR3',
    N: 'PF0',
    O: 'PF1',
    P: 'PF2',
    Q: 'PF3',
    R: 'AI0',
    S: 'ILB',
    T: 'PWB',
    U: 'PRB',
    V: 'PFB',
    W: 'KWB',
    X: 'KRB',
    Y: 'VL0',
    Z: 'DI',
    a: 'BAT',
    b: 'DBM',
    c: 'RL1',
    d: 'FS1',
    e: 'FS2',
    f: 'CN1',
    g: 'CN2',
    h: 'KW0',
    i: 'KW1',
    j: 'KW2',
    k: 'KW3',
    l: 'KR0',
    m: 'KR1',
    n: 'KR2',
    o: 'KR3',
    p: 'CT1',
    q: 'CP1',
    r: 'CT2',
    s: 'CP2',
    t: 'TP1',
    u: 'TP2',
    v: 'RS1',
    w: 'RS2',
    x: 'RS3',
    y: 'RS4',
  },
  parserUDPCode: (inputStr) => {
    inputStr = inputStr.split('_');
    let dig = inputStr[0].replace(/[^\d.]/g, '_');
    dig = dig.substr(1).split('_');
    console.log('parserUDPCode dig', dig);
    let str = inputStr[0].replace(/(\d|\.)/g, '');
    str = str.split('');
    console.log('parserUDPCode str', str);
    const obj = {};
    obj[main.UDPcode['A']] = `110${dig[0].substr(0, 2)}0${dig[0].substr(2, 4)}`;
    for (let i = 1; i < str.length; i++) {
      obj[main.UDPcode[str[i]]] =
        (dig[i] + '').indexOf('.') !== -1
          ? parseFloat(dig[i])
          : parseInt(dig[i]);
    }
    const parsedZIPevent = function (e) {
      e = 'eep_' + e.split('ep')[1];
      console.log('B ******* eep: ', e);
      return e;
    };

    if (inputStr[1] !== undefined) {
      let event = '';
      if (inputStr[2] !== undefined) {
        event = inputStr[2].substring(1);
        console.log('A event', event);
        if (event.indexOf('ep') !== -1) event = parsedZIPevent(event);
        else if (event.length == 1) event = main.UDPcode[event];
        obj['EVT'] = event.replace('-', '_');
      }
      if (inputStr[1].indexOf('e') === -1) {
        const zeros = (inputStr[1] || '').split('');
        zeros.forEach((z) => (obj[main.UDPcode[z]] = 0));
      } else {
        event = inputStr[1].substring(1);
        console.log('B event', event);
        if (event.indexOf('ep') !== -1) event = parsedZIPevent(event);
        else if (event.length == 1) event = main.UDPcode[event];
        obj['EVT'] = event.replace('-', '_');
      }
    }
    return obj;
  },
  async mainAction(db, dbname, q) {
    const ret = await db
      .collection('widgets')
      .find({ idDevice: q.idDevice })
      .limit(1)
      .toArray();
    let widget = ret[0];

    if (SHOW_REQUEST_QUERY) console.log(':::: q', q);
    if (q.event || q.evt)
      console.log('DEBUG EVENT REQUEST:', JSON.stringify(q));

    if (widget !== undefined) {
      const obj = {};
      let values = [];
      let eventRec = null;
      let eventThr = null;

      for (let key in q) {
        if (
          (key.toUpperCase() == 'EVENT' || key.toUpperCase() == 'EVT') &&
          q[key] !== ''
        ) {
          eventRec = q[key];
          console.log('eventRec', eventRec);

          if (!eventRec.toLowerCase().includes('eep')) {
            const thrEvent = eventRec.split('_');
            eventRec = thrEvent[0];
            if (thrEvent[1] !== undefined) eventThr = thrEvent[1];
          }

          if (eventRec.toUpperCase().substr(0, 2) !== 'DI') {
            if (widget[eventRec] !== undefined) {
              if (eventRec.toUpperCase().startsWith('T')) {
                widget[eventRec].eventValue = q[eventRec] || q['TC'];
              } else if (eventRec.toUpperCase().startsWith('H')) {
                widget[eventRec].eventValue = q[eventRec] || q['HM'];
              } else {
                widget[eventRec].eventValue = q[eventRec];
              }
              main.callAction(
                { idDevice: q.idDevice, key: eventRec },
                widget[eventRec],
                eventThr,
                q,
              );
              console.log(
                chalk.bgRed(
                  '  --->>  ' +
                    eventRec +
                    ' ' +
                    widget[eventRec].name +
                    ': ' +
                    widget[eventRec].eventValue,
                ),
              );
            }
          } else {
            console.log('DI ::::::::::::::: ');
            if (widget['DI'] !== undefined) {
              widget['DI'].eventValue = q['DI'];
              main.callAction(
                { idDevice: q.idDevice, key: eventRec },
                widget['DI'],
                eventThr,
                q,
              );
              console.log(
                chalk.bgYellow(
                  '  --->>  DI ' +
                    widget['DI'].name +
                    ': ' +
                    widget['DI'].eventValue,
                ),
              );
            }
          }
        }

        if (
          q.hasOwnProperty(key) &&
          key != 'idDevice' &&
          key.toUpperCase() != 'EVENT' &&
          key.toUpperCase() != 'EVT' &&
          key != 'BF' &&
          key.toUpperCase() != 'TS'
        ) {
          if (widget[key] !== undefined) {
            if ((q[key] + '').indexOf('.') !== -1) q[key] = parseFloat(q[key]);
            if (
              widget[key] !== undefined &&
              widget[key].hasOwnProperty('disabled') !== true
            )
              values.push({ v: q[key], k: key });
          } else {
            const osbj = {};
            osbj[key] = {
              idKey: key.substring(0, 2),
              name: key,
              units: '',
              type: 'knob',
              scale: 1,
              color: '#f92a4d',
              min: 0,
              max: 5000,
            };
            main.updateOneRecord('widgets', { idDevice: q.idDevice }, osbj);
          }
        }
      }

      obj.idDevice = q.idDevice;
      obj.reads = values;
      obj.idTime = new Date();

      if (q['BF'] !== undefined) {
        if (q['BF'] > 1546300800) {
          obj._id = objectIdFromEpoch(q['BF']);
          obj.idTime = new Date(1000 * q['BF']);
        } else {
          obj._id = objectIdFromEpoch(0);
          obj.idTime = new Date(0);
        }
      }

      const collection = 'kvalues_' + q.idDevice.substring(2, 5);
      try {
        await db.collection(collection).insertOne(obj);
        numRequest++;
        if (eventRec !== null && eventRec !== undefined) {
          if (dbname !== 'db_AWSpro') {
            if (io)
              io.to(q.idDevice).emit('events', {
                idDevice: q.idDevice,
                event: eventRec,
                reads: obj.reads,
              });
            if (socketAmazon)
              socketAmazon.emit('refresh', {
                idDevice: q.idDevice,
                event: eventRec,
                reads: obj.reads,
              });
          }
          console.log(':::::::::: eventRec', {
            idDevice: q.idDevice,
            event: eventRec,
          });
        } else {
          if (dbname !== 'db_AWSpro') {
            if (io)
              io.to(q.idDevice).emit('events', {
                idDevice: q.idDevice,
                event: 'COM',
              });
            if (socketAmazon)
              socketAmazon.emit('refresh', {
                idDevice: q.idDevice,
                event: 'COM',
              });
          }
        }
        console.log(
          chalk.cyan(
            dbname + ' #' + numRequest + ': Stored with _id: ' + obj._id,
          ),
        );
        console.log(chalk.cyan(`:\n${JSON.stringify(q, null, 2)}`));

        if (SHOW_REQUEST_QUERY)
          fs.appendFile(
            'comm.txt',
            tools.timeConverter(new Date()) +
              ' - comm -> ' +
              JSON.stringify(obj) +
              '\n',
            (err) => {
              if (err) throw err;
              console.log('Saved in comm.txt');
            },
          );

        return obj._id !== undefined && obj._id !== null ? obj._id : false;
      } catch (err) {
        console.log('err', err.message);
        return false;
      }
    } else {
      console.log('not widget for: ', q.idDevice);
      if (main.preCheckEntryKey(q, ['idDevice'])) {
        const ob = {};
        ob.deviceID = 0;
        ob.defkey = 'PW0';
        for (let index in q) {
          if (q.hasOwnProperty(index)) {
            if (index != 'idDevice') {
              if (
                index.toUpperCase() !== 'EVENT' &&
                index.toUpperCase() !== 'EVT' &&
                index.toUpperCase() !== 'TS'
              )
                ob[index] = {
                  idKey: index.substring(0, 2),
                  name: index,
                  units: '',
                  type: 'knob',
                  scale: 1,
                  color: '#36414f',
                  min: 0,
                  max: 5000,
                };
            } else {
              ob.idDevice = q[index];
            }
          }
        }
        console.log('-----> ', ob);
        main.insertRecord(db_MAIN, 'widgets', ob, (e) => console.log(e));
      }
      return false;
    }
  },
  async dbWriter(req, cb) {
    let q =
      req.body.idDevice !== undefined || req.body.e !== undefined
        ? req.body
        : req.query;

    console.log('-----------------------------------------------------');

    let strParsed = {};
    if (q.e !== undefined) {
      strParsed = main.parserUDPCode(q.e);
      q = strParsed;
      console.log('UDP parsed:', q);
    } else {
      console.log('idDevice > ' + q.idDevice);
    }

    if (q.event || q.evt)
      console.log(chalk.yellow('::::----------> event ' + q.event));
    if (strParsed.EVT)
      console.log(chalk.yellow('::::----------> event ' + strParsed.EVT));

    if (q.event || q.evt || strParsed.EVT)
      fs.appendFile(
        'eventsLog.txt',
        q.idDevice + '  ' + new Date() + ' : ' + JSON.stringify(q) + '\n',
        () => {},
      );

    if (connMongodb_MAIN && q.idDevice !== undefined) {
      q.idDevice = q.idDevice + '';
      const idDbWrite = await main.mainAction(db_MAIN, 'db_MAIN', q);

      if (q.idDevice.substring(3, 6) === '010') {
        main.lastCloseCheck = main.lastCloseCheck || {};
        const now = Date.now();

        // Throttle the heavy auto-close check to at most once per minute per device
        if (
          !main.lastCloseCheck[q.idDevice] ||
          now - main.lastCloseCheck[q.idDevice] > 60000
        ) {
          main.lastCloseCheck[q.idDevice] = now;
          try {
            const updated = await closeDelayedOrder(q.idDevice);
            if (updated && updated.length > 0 && updated[0])
              console.log('updated ::: ', updated);
          } catch (e) {
            console.log('closeDelayedOrder error', e.message);
          }
        }
      }

      cb(idDbWrite);
    } else {
      cb(false);
    }
  },
};

async function createIncid(data, timeout = 5000) {
  try {
    const rs = await axios({
      url: CHVHOST + '/crea_ticket?sap-client=100',
      method: 'post',
      data: { aufnr: 12117804, werks: 1000, ...data },
      headers: {
        'Content-Type': 'application/json',
        Authorization: CHVAUTH,
      },
      timeout,
    });
    return rs.data;
  } catch (err) {
    console.error('Error creating incident:', err.code || err.message);
    return { error: err.code || err.message };
  }
}

const logAutoOperation = (line, action, details) => {
  const logMsg = `UTC ${new Date().toISOString()} - Line ${line} - Process: ${action} - ${details}\n`;
  fs.appendFile('automatic_stops.txt', logMsg, (err) => {
    if (err) console.error('Error writing to automatic_stops.txt:', err);
  });
};

async function closeDelayedOrder(idunit) {
  const getCNTValues = (data, cnt) => {
    const cntValues = [];
    for (const count of data) {
      const cntRead = count.reads.find((read) => read.k === cnt);
      if (cntRead) {
        cntValues.push(cntRead.v);
      }
    }
    return cntValues;
  };

  function movingMoreThanMcStops(arr) {
    if (arr.length < 3) return false;
    let changes = 0;
    for (let i = 0; i < arr.length - 1; i++) {
      if (arr[i] !== arr[i + 1]) {
        changes++;
      }
    }
    return changes >= 2;
  }

  const getUnitInfo = (unit) => {
    const lines = [];
    const cnts = [];
    for (const key in unitsLines) {
      if (unitsLines[key].unit === unit) {
        lines.push(key);
        cnts.push(unitsLines[key].cnt);
      }
    }
    return { lines, cnts };
  };

  const unitinfo = getUnitInfo(idunit);
  const datarecords = await main.getRecordsMapProm(
    'kvalues_010',
    { idDevice: idunit },
    { _id: 0, idDevice: 0, idTime: 0 },
    12,
    { _id: -1 },
  );

  if (unitinfo.lines && unitinfo.lines.length > 0) {
    return Promise.all(
      unitinfo.lines.map(async (line, index) => {
        const now = parseInt(Date.now() / 1000);
        const ONE_DAY_AGO = now - 24 * 60 * 60;
        const MAX_STOP_DURATION = 12 * 60 * 60;

        const stops = await main.getRecordsMapProm(
          'linestops_010',
          {
            to: 0,
            line,
            from: { $gt: ONE_DAY_AGO },
          },
          { stopblock: 0, role: 0, kisdd: 0, pernr: 0, posnr: 0, category: 0 },
          16,
          { _id: -1 },
        );

        if (stops.length > 0) {
          const cntValues = getCNTValues(datarecords, unitinfo.cnts[index]);
          const lineIsMoving = movingMoreThanMcStops(cntValues);

          logAutoOperation(
            line,
            'AutoClose_Check',
            `Moving: ${lineIsMoving}, Counters: [${cntValues.join(', ')}]`,
          );

          if (lineIsMoving) {
            return stops
              .map((stop) => {
                if (now - stop.from >= MAX_STOP_DURATION) {
                  logAutoOperation(
                    line,
                    'AutoClose_Skip',
                    `Stop ${stop._id} - Duration: ${
                      Math.round(((now - stop.from) / 3600) * 10) / 10
                    } hours`,
                  );
                  return null;
                }

                main.updateOneRecord(
                  'linestops_010',
                  { _id: safeObjectId(stop._id) },
                  { to: now },
                );

                const startDate = new Date(stop.from * 1000);
                const duration = Math.round((now - stop.from) / 60);

                logAutoOperation(
                  line,
                  'AutoClose_Success',
                  `Stop ${
                    stop._id
                  } - Started: ${startDate.toISOString()} - Duration: ${duration} minutes`,
                );

                createIncid({
                  arbpl: stop.line,
                  grund: stop.subcat,
                  ltxa1: stop.msg || '',
                  tmstart: stop.from,
                  tmend: now,
                }).then((incid) => {
                  if (incid && incid.error) {
                    logAutoOperation(
                      line,
                      'AutoClose_IncidentError',
                      `Stop ${stop._id} - Error: ${incid.error}`,
                    );
                  }
                });

                return { _id: stop._id, cnt: unitinfo.cnts[index], line };
              })
              .filter(Boolean);
          } else {
            logAutoOperation(line, 'AutoClose_NoAction', 'Line not moving');
            return [];
          }
        }
        return [];
      }),
    );
  } else {
    return { updated: [] };
  }
}

/* > ----------------------------- HTTP routes ----------------------------- */

// Device IP:port lookup (was Redis; now the shared Mongo KV store)
app.get('/getRedisObj', async (req, res) => {
  const rep =
    req.query.key !== undefined ? await kv.getAsync(req.query.key) : null;
  let parsed = false;
  try {
    if (rep) parsed = JSON.parse(rep);
  } catch (e) {
    parsed = rep;
  }
  res.status(200).send(parsed);
});

// Push a message to a device over UDP using its last known ip:port
app.post('/pushMsgUDP', async (req, res) => {
  const msg = req.body.msg || 'Push UDP default test!';
  const ack = Buffer.from(msg);
  const raw = await kv.getAsync(req.body.key);
  if (!raw) return res.status(200).send({ pushed: false });
  let data;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    return res.status(200).send({ pushed: false });
  }
  serverUDP.send(ack, 0, ack.length, data.port, data.ip, (err, bytes) => {
    if (!err) {
      console.log(
        `Sent PUSH data:${ack} back to ${data.ip}:${data.port} bytes: ${bytes}`,
      );
      res
        .status(200)
        .send({ pushed: msg, ip: data.ip, port: data.port, bytes });
    } else {
      console.log(`PUSH error`);
      res.status(200).send({ pushed: false });
    }
  });
});

// http://<host>:50651/delay?t=2000
app.get('/delay', function (req, res) {
  let ms = req.query.t;
  ms = ms > 5000 || isNaN(ms) ? 500 : parseInt(ms);
  setTimeout(() => res.status(200).send({ delay: ms }), ms);
});

// Multi-server DB sync is not configured in the modern stack (single DB).
app.get('/syncDB', function (req, res) {
  res.status(200).send(false);
});

app.route('/getrecords').post(function (req, res) {
  const q = req.body;
  if (q.collection !== undefined) {
    console.log(chalk.blue.cyan('Call to POST /getrecords'));
    const obj = {
      query: q.query,
      projection: q.projection,
      limit: parseInt(q.limit),
      sort: q.sort,
    };
    main.getRecords(db_MAIN, q.collection, obj, (rs) => {
      res.status(200).send(rs);
    });
  } else {
    res.status(200).send(false);
  }
});

// Device telemetry intake (GET and POST)
app.get(['/request', '/r'], (req, res) => {
  console.log('GET -------- ');
  main.dbWriter(req, (id) => {
    res.status(200).send(id ? '1' : '0');
  });
});

app.post(['/request', '/r'], (req, res) => {
  main.dbWriter(req, (id) => {
    res.status(200).send(id ? '1' : '0');
  });
});

app.get('/test______9', async (req, res) => {
  const updated = await closeDelayedOrder('110100001');
  res.status(200).send({ updated });
});

/* > ------------------------------- bootstrap ----------------------------- */

async function start() {
  await initDatabase();
  db_MAIN = getDb();
  connMongodb_MAIN = Boolean(db_MAIN);
  if (!connMongodb_MAIN) {
    console.log(
      chalk.red('dbwriterAWS: MongoDB not connected — intake disabled'),
    );
  }
  await kv.ensureIndexes();

  const httpServer = app.listen(PORT, () => {
    console.log(chalk.keyword('lime')(`dbwriterAWS HTTP listening on ${PORT}`));
  });

  // socket.io v4 server
  io = new Server(httpServer, { cors: { origin: '*' } });

  // Cross-server client link to the API server (keebus.pro)
  socketAmazon = ioClient(
    process.env.SOCKET_UPSTREAM_URL || 'https://keebus.pro',
    { secure: false, reconnection: false },
  );
  socketAmazon.on('connect', function () {
    socketAmazon.emit('refresh', 'hello server SSL keebus.pro');
    console.log('socket connected SSL keebus.pro');
  });
  socketAmazon.on('connect_error', (err) =>
    console.warn('upstream socket error:', err.message),
  );

  // UDP intake
  if (UDP_ENABLED) {
    serverUDP = dgram.createSocket('udp4');
    serverUDP.bind(PORT);

    serverUDP.on('listening', function () {
      const address = serverUDP.address();
      console.log(
        'UDP server listening ' + address.address + ':' + address.port,
      );
    });

    serverUDP.on('message', async (msgBuf, rinfo) => {
      const msg = msgBuf.toString();
      const body = main.parserUDPCode(msg);

      console.log(body.idDevice);
      console.log(`UDP ASCII: ${msg}`);
      console.log('rinfo', rinfo);

      await kv.setAsync(
        body.idDevice,
        JSON.stringify({ ip: rinfo.address, port: rinfo.port }),
      );

      main.dbWriter({ body }, (id) => {
        console.log(chalk.yellow('UDPwriteOK:', id));
        if (UDP_ACK && body.EVT !== undefined) {
          console.log(`:::: event ${body.EVT}!`);
          const ack = Buffer.from(id !== false ? '1' : '0');
          serverUDP.send(
            ack,
            0,
            ack.length,
            rinfo.port,
            rinfo.address,
            function (err, bytes) {
              console.log(
                `sent ACK data:${ack} back to ${rinfo.address}:${rinfo.port} bytes: ${bytes}`,
              );
            },
          );
        }
      });
    });

    serverUDP.on('error', function (err) {
      console.log('UDP server error: \n' + err.stack);
      serverUDP.close();
    });

    serverUDP.on('close', function () {
      console.log('UDP server closed.');
    });
  }

  if (RESTART_ALERT) {
    main.pushMsg(
      'dbWriterAWS',
      'rebooted at: ' + tools.timeConverter(Date.now() + 7200000),
    );
    emailService
      .sendEmail({
        from: emailFrom,
        to: 'vicent@ibanyez.com',
        subject: 'Keebus Alert',
        text:
          'dbWriterAWS rebooted at: ' +
          tools.timeConverter(Date.now() + 7200000),
      })
      .then((info) =>
        console.log(chalk.yellow('Message sent:', info && info.messageId)),
      )
      .catch((err) => console.log('Error occurred. ' + err.message));
  }

  console.log(chalk.blue('Keebus dbwriterAWS (V4) started'));
  const used = process.memoryUsage();
  for (let key in used) {
    console.log(
      `${key} ${Math.round((used[key] / 1024 / 1024) * 100) / 100} MB`,
    );
  }
}

async function shutdown(signal) {
  console.log(
    chalk.yellow(`\ndbwriterAWS received ${signal}, shutting down...`),
  );
  try {
    if (serverUDP) serverUDP.close();
    if (socketAmazon) socketAmazon.close();
    await closeDatabase();
  } catch (e) {
    console.log('shutdown error', e.message);
  }
  process.exit(0);
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

if (require.main === module) {
  start().catch((err) => {
    console.error(chalk.red('dbwriterAWS startup error:'), err);
    process.exit(1);
  });
}

module.exports = { app, main, tools, start };
