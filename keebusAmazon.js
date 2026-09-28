/* > ----------------------------- keebus server --------------------------- */
const dotenv = require('dotenv').config();
process.env['NTBA_FIX_319'] = 1; //fix message from telegram
const PORT = process.env.SSLPORT || 56712; //test 50651 56712
//const PORT = process.env.DEVPORT || 50900;  //test 50651 56712
const express = require('express');
// const io = require('@pm2/io')
const moment = require('moment-timezone');
const session = require('express-session');
const xl = require('excel4node');
const TelegramBot = require('node-telegram-bot-api');
const axios = require('axios');
const request = require('request');
const { spawn } = require('child_process');
//const Twit = require('twit');
// const geoip = require('geoip-lite');
const redis = require('redis');
const { promisify } = require('util');
// const neatCsv = require('neat-csv');
//const morgan = require('morgan');
const CryptoJS = require('crypto-js');
const app = express();
const https = require('https');
const xlsx = require('node-xlsx').default;
const cron = require('node-cron');
const pure = require('./src/common/pure.js');
let intelligenceModules = null;

// Keep intelligence lazy so disabled mode does not affect core startup paths.
function loadIntelligenceModules() {
  if (!intelligenceModules) {
    intelligenceModules = {
      polling: require('./intelligence/polling'),
      inspection: require('./intelligence/inspection'),
      timelineEngine: require('./intelligence/timelineEngine'),
      collections: require('./intelligence/collections'),
      metadata: require('./intelligence/deviceMetadata'),
    };
  }
  return intelligenceModules;
}
// https://codepunk.io/streaming-excel-to-the-browser-in-node-js-and-javascript/
// https://newcodingera.com/xlsx-files-in-nodejs/
if (process.env.HIDE_CONSOLE == 'true') {
  const currentDate = new Date();
  const isoDate = currentDate.toISOString();
  console.log('Warning: console OFF!', isoDate);
  console.log = function () {};
}
// mutted for console
const rangeIp = '109.81.';
const rangeIpTemp = '147.161.';
const whiteIPs = [
  '146.70.129.20',
  '185.209.193.2',
  '212.170.251.69',
  '185.197.0.145',
  '185.209.193.2',
  '185.209.193.32',
  '5.40.224.92',
  '79.108.246.178',
  '109.81.160.148',
  '46.25.80.132',
  '92.185.59.213',
  '84.124.232.253',
  '85.49.248.139',
  '217.114.44.4',
  '79.127.154.3',
  '52.50.92.102',
  '109.81.0.234',
];
const CHVAUTH = 'Basic T1BFMTAwMDppbmljaW8=';
const CHVHOST = process.env.CHVHOST;
const API_AUTH = process.env.API_AUTH;
const API_AUTH_KEY = process.env.API_AUTH_KEY;
const ANALYTICS_SECRET = process.env.ANALYTICS_SECRET || '';
// comma-separated site ids, e.g. ANALYTICS_ALLOWED_SITES=site1,site2,site3
const ANALYTICS_ALLOWED_SITES = (
  process.env.ANALYTICS_ALLOWED_SITES || 'mysite'
)
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const ANALYTICS_COLL = {
  visit: 'analytics_visits',
  download: 'analytics_downloads',
};

console.log('CHVHOST', CHVHOST);
console.log('API_AUTH', API_AUTH);

// const HOST = `http://keebus.co:${PORT}`;
// const HOST = process.env.HOST;
const MongoClient = require('mongodb').MongoClient;
// const assert = require('assert');
const chalk = require('chalk');

const nodemailer = require('nodemailer');
//const transporter = nodemailer.createTransport({host:'secureuk75.sgcpanel.com', secure: true, port: 465, auth: {user:'mail@keebus.com',pass: 'm714H6EebKr1302$' }}); // it fails now
// const transporter = nodemailer.createTransport(`smtps://${emailFrom}:m714weH6EebKr1302@secureuk75.sgcpanel.com`);
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.hostinger.com',
  port: 465,
  secure: 'true',
  auth: {
    user: 'info@keebus.com',
    pass: process.env.SMTP_PASS || 'wodhavmyhpe2hijWih!',
  },
});
const { RateLimiterRedis } = require('rate-limiter-flexible');
const Pushover = require('node-pushover');
const ObjectId = require('mongodb').ObjectID;
const async = require('async');
const compression = require('compression');
// const calc = require('./app/calc');
const simplify = require('./app/simplify');
const path = require('path');
const authorizer = require('./app/authorizer');
const Cryptr = require('cryptr');
const cryptr = new Cryptr('D3sp3rt4_F3rr0?m707');
// const { exec } = require('child_process');
const bodyParser = require('body-parser');
// const FileStore = require('session-file-store')(session);
// const router = require('./include/router');
//const shell = require('node-powershell');

const fs = require('fs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
// https://keebus.pro/apidocs/?k=AF93A01Z
// io.init({
//   transactions: true, // will enable the transaction tracing
//   http: true // will enable metrics about the http server (optional)
// })

const EXP_HOURS = 8;
const orderlog = true;
const tokenParticle = 'c3afa5ee090dc448cd3f30c5db271c1830c6e47a';
const altTokenParticle = 'a81bfee4ee315a6e7d066483323c4abb156fc47f';
const altTokenUnits = ['2a0043000c51343334363138'];
const particleAPI = 'https://api.particle.io/v1/devices';
const now = Date.now();

const CRYPTOMGS = false;

const RESTART_ALERT = true;

// const T = new Twit({
//   consumer_key:         'X2RZQ3FTLThYQThyanN5aW8xYWs6MTpjaQ',
//   consumer_secret:      'fqjW2CQJq6GW1GHNjz7R_30lp4ZTg4rsKTV-NIwGrqC7-CboO7',
//   access_token:         '6898422-UBmHWVC7Gj817qAG8kBfNWUPFm92JdGPILJDbcAjoF',
//   access_token_secret:  'p6W50siAviTrbATJQ1Jnd96BSaUeXlYRBW59eSwVeh8ce',
//   timeout_ms:           60*1000,  // optional HTTP request timeout to apply to all requests.
//   strictSSL:            false,     // optional - requires SSL certificates to be valid.
// })

// const cmd = require('node-cmd');
// cmd.get('mongod --auth --port 27017 --bind_ip 172.26.13.6 --dbpath /data/db', (err, data, stderr) => console.log(data))

const AWS = true;
//const PUSH_ENABLED = true;

//const REDISHOST = '127.0.0.1';
//const REDISPORT = 6379;
//const clientRed = redis.createClient(REDISPORT, REDISHOST);
const clientRed = redis.createClient({ enable_offline_queue: false });
const getAsync = promisify(clientRed.get).bind(clientRed);
const setAsync = promisify(clientRed.set).bind(clientRed);
clientRed.on('error', (err) => console.error('ERR:REDIS:', err));
clientRed.on('connect', function () {
  console.log(`Redis connected at LOCALHOST`);
});

const conn = {};
conn.version = '4.20';
let ordersPool = []; //SAP by now orders pool array, TODO -> to db
const poolSAP = {};

//const session_protected = true;
const pushobj = new Pushover({
  token: 'agx4pzg6p6o9ft9zsws3in8er5w5w6',
  user: 'umLRXk5PVBa7dWuxK4n2ye6dyDUyZF',
});

const optCert = {
  //  cert: fs.readFileSync('/etc/letsencrypt/archive/keebus.pro-0001/fullchain1.pem','utf8'),
  //  key: fs.readFileSync('/etc/letsencrypt/archive/keebus.pro-0001/privkey1.pem','utf8')
  cert: fs.readFileSync(
    '/etc/letsencrypt/live/keebus.pro-0001/fullchain.pem',
    'utf8',
  ),
  key: fs.readFileSync(
    '/etc/letsencrypt/live/keebus.pro-0001/privkey.pem',
    'utf8',
  ),
};
// https://docs.bitnami.com/aws/how-to/generate-install-lets-encrypt-ssl/ + IMPORTANT.TXT

// //https
const socket = require('socket.io');
const server = https.createServer(optCert, app);
const io = socket(server.listen(PORT));

//http
// const io = require('socket.io').listen(app.listen(PORT));

// /status
if (process.env.EXPRESS_STATUS_MONITOR == 'true')
  app.use(require('express-status-monitor')({ websocket: io }));

const token = process.env.TELEGRAM_TOKEN;
const bot = new TelegramBot(token, { polling: true });

// const microAi_bot = new TelegramBot('5728633876:AAGqZMPNdwlMJXjio9l3AigUcWNsea4L6gk', { polling: true });

const tokenCryptoniter = '2091139259:AAGldpnwlgpxFs__WgPchdyXgklnLPwLe7o';
const botCrt = new TelegramBot(tokenCryptoniter, { polling: true });
const groupIdTelegram = '-1001417099841';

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

const token_chovi = 'FsdG@VkX1X0egxxSa2D1%fk59EkT$A1P05t3aa4tR0';

// very IMPORTANT!!!!
// https://telegram.me/keebusbot/?start=test
// create QR ( with user number) and send user to this URL
// link https://telegram.me/keebusbot/?start=59c63f37c9e1ed164fa3af05 (id user)

// bot.onText(/\/word (.+)/, (msg, match) => {
//   const chatId = msg.chat.id;
//   const word = match[1];
//   console.log('-----',msg.message_id);
//   axios.get(`${process.env.OXFORD_API_URL}/entries/en-gb/${word}`, {
//       params: {
//         fields: 'definitions',
//         strictMatch: 'false'
//       },
//       headers: {
//         app_id: process.env.OXFORD_APP_ID,
//         app_key: process.env.OXFORD_APP_KEY
//       }
//     })
//     .then(response => {
//       const parsedHtml = JSON.stringify(response.data.results[0].lexicalEntries[0].entries[0].senses[0].definitions);
//       console.log('chatId',chatId)
//     //  console.log('parsedHtml',parsedHtml)
//       bot.sendMessage(chatId, parsedHtml, { parse_mode: 'HTML' })
//     })
//     .catch(error => {
//        const errorText = error.response.status === 404 ? `No definition found for the word: <b>${word}</b>` : `<b>An error occured, please try again later</b>`;
//        bot.sendMessage(chatId, errorText, { parse_mode:'HTML'})
//     })
// })

// microAi_bot.onText(/.+/, async (msg, match) => {
//   const chatId = msg.chat.id;
//   const words = match[0];
//   console.log('-----',msg.message_id);
//   //console.log('match',match[0]);

// })

bot.onText(/[T|t]est/, (msg, match) => {
  const chatId = msg.chat.id;
  console.log('-----', msg.message_id);
  console.log('chatId', chatId);
  bot.sendMessage(chatId, 'Test return msg OK', { parse_mode: 'HTML' });
});

// botCrt.onText(/[C|c]rypto/, (msg, match)=> {
//   const chatId = msg.chat.id;
//   console.log('-----',msg.message_id)
//   console.log('chatId',chatId)
//   botCrt.sendMessage(chatId, 'Test return msg OK', { parse_mode: 'HTML' });
// })

bot.onText(/reg_[0-9a-f]+/, async (msg, match) => {
  //console.log(msg)
  try {
    const resp = await bot.sendMessage(
      msg.chat.id,
      `Your ID for this Telegram bot 'keebusbot', is: <b>${msg.chat.id}</b>\nUse this number to receive alert messages from Keebus.`,
      { parse_mode: 'HTML' },
    );
    //console.log('resp bot :::::::::::::::',resp)
  } catch (err) {
    console.log(err);
  }
});

if (RESTART_ALERT)
  bot.sendMessage(935107208, 'keebus.pro re-started', { parse_mode: 'HTML' });

console.log(chalk.blue('Connected at ' + PORT));

app.use(cors());

// const ipFilter = function(req, res, next) {
//   let clientIp = req.ip || req.connection.remoteAddress;
//   if (clientIp.includes('::ffff:')) {
//     clientIp = clientIp.split('::ffff:')[1]
//   }

//   if (whiteIPs.includes(clientIp)) {
//     next();
//   } else {
//     console.log('Blocked IP:', clientIp, '->', req.originalUrl)
//     res.status(403).send('Access denied.')
//   }
// }

const ipFilter = function (req, res, next) {
  // Skip white IP check for /api/current and public analytics track
  if (
    req.path === '/api/current' ||
    req.originalUrl === '/api/current' ||
    req.path === '/api/analytics/track' ||
    req.originalUrl === '/api/analytics/track'
  ) {
    next();
    return;
  }

  let clientIp = req.ip || req.connection.remoteAddress;
  if (clientIp.includes('::ffff:')) {
    clientIp = clientIp.split('::ffff:')[1];
  }
  if (
    whiteIPs.includes(clientIp) ||
    clientIp.startsWith(rangeIp) ||
    clientIp.startsWith(rangeIpTemp)
  ) {
    next();
  } else {
    console.log('Blocked IP:', clientIp, '->', req.originalUrl);
    return req.socket.destroy(); // no response, connection closed immediately
  }
};

app.use(ipFilter);

app.use(function (req, res, next) {
  res.header('Access-Control-Allow-Origin', '*');
  res.header(
    'Access-Control-Allow-Headers',
    'Origin, X-Requested-With, Content-Type, Accept, X-KB-Secret',
  );
  next();
});

// app.get('*', function(req, res, next){
//   if(req.headers.host == '.keebus.pro')
//     req.url = '/api' + req.url;
//   next()
// })

app.use(compression());
app.use(bodyParser.json()); // to support JSON-encoded bodies
app.use(
  bodyParser.urlencoded({
    // to support URL-encoded bodies
    extended: true,
  }),
);

app.use(express.static(__dirname + '/build')); //ok

app.use('/kb', express.static(__dirname + '/statics/kb'));
app.use('/QRs', express.static(__dirname + '/statics/QRs'));
app.use('/apidocs', express.static(__dirname + '/statics/apidocs'));
app.use('/webapps', express.static(__dirname + '/statics/webapps'));
app.use('/homealarm', express.static(__dirname + '/statics/homealarm'));

// app.get(['/dashboard','/settings','/forms','/login'], function (req, res) {
//    res.sendFile(path.join(__dirname, '/htdocs/portal/build', 'index.html'))
// })

// https://crontab.guru/#0_*_*_*_*

// function deleteTweets(){
//   for(let i=0;i<100;i++) {
//     const tick = (i) => {
//         return function() {
//             T.get('users/show', { screen_name: 'banzy', count: 1 }, function(err, data, response) {
//                    data.status && data.status.id_str && T.post('statuses/destroy/:id', { id: data.status.id_str }, function (err, data, response) {
//                         console.log(`${data.id_str} :: ${data.created_at}`)
//                         console.log(chalk.cyanBright(data.text))
//                     })
//              })
//         }
//     }
//     setTimeout(tick(i), 500 * i);

//   }
// }

// deleteTweets();

// post tweet
// T.post('statuses/update', { status: 'hello world!' }, function(err, data, response) {
//   console.log(data)
// })

// cron.schedule("0 */4 * * *", function() {  //every hour    //every 10 seconds  */10 * * * * *
//   console.log("---------------------");
//   console.log("Running Cron Job Virus Status");

//   extra.getVirusCases(data =>{
//      keebus.insertRecordOnBackup('virus',data, (e) => console.log(e))
//      const parsedHtml = JSON.stringify(data.totals, null, 2);
//      bot.sendMessage('935107208', parsedHtml, { parse_mode: 'HTML' });
//    })
// })

//const result = calc.sum([3,4,10,2]);
//console.log(`The result is: ${result}`);

//const url = 'mongodb://212.227.252.53/keebus';
//localhost
// const DBserver = 'mongodb1.webrahost.eu:27017';
// const url = 'mongodb://MTR_amd298374:uUeuEPjdh8398@'+ DBserver +'/'+ conn.database+'?&authSource=keebus';
//const url = 'mongodb://MTR_amd298374_kdDreF:uUeuEPjdh8398@82.165.135.12:10242/admin?3t.connectTimeout=10000&3t.uriVersion=2&3t.connectionMode=direct&readPreference=primary&3t.connection.name=Keebus&3t.socketTimeout=0';
// Atlas mongo cloud
// const DBserver = 'cluster0-shard-00-00-9pvcm.mongodb.net:27017,cluster0-shard-00-01-9pvcm.mongodb.net:27017,cluster0-shard-00-02-9pvcm.mongodb.net:27017';
//const url = 'mongodb://MTR_amd298374_kdDreF:uUeuEPjdh8398@'+ DBserver +'/'+ conn.database+'?ssl=true&replicaSet=Cluster0-shard-0&authSource=admin';

//Amazon
let DBserver = '172.26.13.6:27017';
let url =
  'mongodb://MTR_amd298374_kdDreF:uUeuEPjdh8398@' +
  DBserver +
  '/keebus?&authSource=admin';

if (!AWS) {
  //Windows
  DBserver = '82.165.135.12:' + process.env.MONGO_PORT;
  url =
    'mongodb://' +
    process.env.MONGO_USER +
    ':' +
    process.env.MONGO_PW +
    '@' +
    DBserver +
    '/keebus?&authSource=admin';
}
console.log('DBserver', DBserver);

const clickatellHttpStr =
  'https://api.clickatell.com/http/sendmsg?user=keebus&password=oeokkk939_eidfu83838&api_id=3617778';
//     https://api.clickatell.com/http/sendmsg?user=USERNAME&password=PASSWORD&api_id=3617778&to=420792735957&text=Message

// const clockwork = require('clockwork')({key: '1c4c5947f7dde43a218236985c34f609012bd2a6'});
// const clockworkSMS = true;
// const mysqlDump = require('mysqldump');
//const Backup = require("backup-mongodb");
// const archiver = require('archiver');
let connMongoDB = false;
let db = null;
let dbbackup = null;
let mongoClient = null;
let mongoReconnecting = false;
const MONGO_RECONNECT_DELAY_MS = 5000;
const MONGO_WATCHDOG_INTERVAL_MS = 15000;
let intelligencePoller = null;
let intelligencePollingStarting = false;
let intelligenceBackfill = {
  running: false,
  startedAt: null,
  finishedAt: null,
  exitCode: null,
  output: '',
};

function maybeStartIntelligencePolling() {
  if (intelligencePoller || intelligencePollingStarting) return;

  if (process.env.INTELLIGENCE_ENGINE_ENABLED !== 'true') return;

  let polling;
  try {
    polling = loadIntelligenceModules().polling;
  } catch (error) {
    console.error('Intelligence polling unavailable:', error);
    return;
  }
  const { getPollingConfig, initializeIntelligencePolling } = polling;
  const config = getPollingConfig(process.env);
  if (!config.enabled || config.mode !== 'polling' || !db) return;

  intelligencePollingStarting = true;
  initializeIntelligencePolling({ db, config, logger: console })
    .then((poller) => {
      intelligencePoller = poller;
      console.log('Intelligence polling enabled');
    })
    .catch((error) => {
      console.error('Intelligence polling initialization failed:', error);
    })
    .finally(() => {
      intelligencePollingStarting = false;
    });
}

function processIntelligenceRecord(processorName, record) {
  // This guard must stay before lazy loading: core request paths remain no-op when disabled.
  if (process.env.INTELLIGENCE_ENGINE_ENABLED !== 'true' || !db) return;

  try {
    const processor = loadIntelligenceModules().timelineEngine[processorName];
    Promise.resolve(processor(record, { db })).catch((error) => {
      console.error(`Intelligence ${processorName} failed:`, error);
    });
  } catch (error) {
    console.error(`Intelligence ${processorName} unavailable:`, error);
  }
}

function startIntelligenceBackfill({
  line,
  allLines,
  from,
  to,
  batchSize,
  delayMs,
}) {
  if (intelligenceBackfill.running)
    return { started: false, reason: 'already_running' };

  const args = [
    path.join(__dirname, 'scripts', 'backfillTimelineEngine.js'),
    allLines ? '--all-lines' : '--line',
    ...(allLines ? [] : [line]),
    '--from',
    from,
    '--to',
    to,
    '--batch-size',
    String(batchSize),
    '--delay-ms',
    String(delayMs),
  ];
  const child = spawn(process.execPath, args, {
    cwd: __dirname,
    env: { ...process.env, INTELLIGENCE_MONGO_URL: url },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  intelligenceBackfill = {
    running: true,
    startedAt: new Date().toISOString(),
    finishedAt: null,
    exitCode: null,
    output: '',
  };
  const appendOutput = (chunk) => {
    intelligenceBackfill.output =
      `${intelligenceBackfill.output}${chunk}`.slice(-20000);
  };
  child.stdout.on('data', appendOutput);
  child.stderr.on('data', appendOutput);
  child.on('error', (error) => {
    appendOutput(`${error.message || error}\n`);
    intelligenceBackfill.running = false;
    intelligenceBackfill.finishedAt = new Date().toISOString();
    intelligenceBackfill.exitCode = 1;
  });
  child.on('close', (exitCode) => {
    intelligenceBackfill.running = false;
    intelligenceBackfill.finishedAt = new Date().toISOString();
    intelligenceBackfill.exitCode = exitCode;
  });

  return { started: true };
}

const tools = {
  DST: false,
  //lastAtmClockupd: Date.now(),
  async atomicTimeDST() {
    return axios
      .get('https://worldtimeapi.org/api/ip')
      .then((res) => {
        console.log(
          chalk.red(
            `********------********* Atomic Clock: ${
              res.data.datetime.split('T')[1]
            }`,
          ),
        );
        //this.lastAtmClockupd = Date.now()
        return res.data;
      })
      .catch((err) => err);
  },
  async checkAtomic(forceAtomic = false) {
    const lastAtmClockupd = await getAsync('lastAtmClockupd'); //change getAsync and setAsync to tools
    this.DST = await getAsync('DST');
    if (
      forceAtomic ||
      lastAtmClockupd === null ||
      (Date.now() - lastAtmClockupd) / 60000 > 1380
    ) {
      const atmret = await this.atomicTimeDST();
      //console.log('atm ret  -------------- ',atmret)
      this.DST = atmret.dst || false;
      console.log('DST -------------- ', this.DST);
      await setAsync('lastAtmClockupd', Date.now());
      await setAsync('DST', this.DST);
    }
  },
  sortObjectbyValue(obj = {}, asc = true) {
    const newObj = {};
    Object.keys(obj)
      .sort((a, b) => obj[asc ? a : b] - obj[asc ? b : a])
      .forEach((s) => (newObj[s] = obj[s]));
    return newObj;
  },
  delayPromised: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  getUnixTimeObjectId: (_id) => {
    const tm = typeof _id != 'undefined' ? _id.toString().substring(0, 8) : 0;
    return parseInt(tm, 16);
  },
  // timeConverter: function(tm){
  //   const a = new Date(tm);
  //   let m = a.getMinutes(); let s = a.getSeconds();
  //   //const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  //   if (m<10) m = '0'+m;
  //   if (s<10) s = '0'+s;
  //   return a.getHours() + ':' + m + ':' + s;
  // },
  timeConverter: function (tm) {
    const a = new Date(tm);
    let m = a.getMinutes(),
      s = a.getSeconds();
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    if (m < 10) m = '0' + m;
    if (s < 10) s = '0' + s;
    return (
      a.getDate() +
      '-' +
      months[a.getMonth()] +
      '-' +
      a.getFullYear() +
      ' ' +
      a.getHours() +
      ':' +
      m +
      ':' +
      s
    );
  },
  setRedisSync: (key, obj) => {
    if (key !== undefined) clientRed.set(key, JSON.stringify(obj || {}));
  },
  csvStringToArray: (strData) => {
    const objPattern = new RegExp(
      '(\\,|\\r?\\n|\\r|^)(?:"([^"]*(?:""[^"]*)*)"|([^\\,\\r\\n]*))',
      'gi',
    );
    let arrMatches = null,
      arrData = [[]];
    while ((arrMatches = objPattern.exec(strData))) {
      if (arrMatches[1].length && arrMatches[1] !== ',') arrData.push([]);
      arrData[arrData.length - 1].push(
        arrMatches[2]
          ? arrMatches[2].replace(new RegExp('""', 'g'), '"')
          : arrMatches[3],
      );
    }
    return arrData;
  },
  objectIdFromDate: function (date) {
    if (typeof date == 'string') date = new Date(date);
    return Math.floor(date.getTime() / 1000).toString(16) + '0000000000000000';
    //    return strTime; //{ _id: { $gt: objectIdFromDate('2013-11-01') } }
  },
  strToMongoOBJ(str) {
    str = decodeURIComponent(str);
    console.log('strToMongoOBJ ', str);
    str = str.replace('{', '');
    str = str.replace('}', '');
    let chunks = str.split(','),
      obj = {};
    for (let c = 0; c < chunks.length; c++) {
      console.log(chunks);
      let split = chunks[c].split(':', 2);
      obj[split[0]] = split[1];
    }
    return obj;
  },
  objectIdFromEpoch: function (timestamp) {
    if (timestamp > 1e12) timestamp /= 1000;
    return parseInt(timestamp).toString(16) + '0000000000000000';
  },
  // timeConverter: function(tm){
  //   const a = new Date(tm);
  //   let m = a.getMinutes();
  //   let s = a.getSeconds();
  //   const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  //   if (m<10) m = '0'+m;
  //   if (s<10) s = '0'+s;
  //   return a.getDate() + '-' + months[a.getMonth()] + '-' + a.getFullYear() + ' ' + a.getHours() + ':' + m + ':' + s;
  // },
  isAuthorized: function (req, cb) {
    // to create keys:  openssl x509 -inform DER -outform PEM -in server.crt -out server.crt.pem
    if (req.headers && req.headers.authorization !== undefined) {
      // console.log('\n');
      // console.log('req.headers --->',req.headers)
      const token = req.headers && req.headers.authorization;
      // console.log('token ==> ',token);
      const privateKey = fs.readFileSync('./cert/tokenkey.pem', 'utf8');
      jwt.verify(token, privateKey, { algorithm: 'HS256' }, (err, user) => {
        err ? cb(false) : cb(user);
      });
    } else {
      cb(false);
    }
  },
  isAuthorizedPromise: (req) => {
    return new Promise((resolve, reject) => {
      if (req.headers && String(req.headers.authorization) !== 'undefined') {
        const token = req.headers.authorization;
        // console.log('token ==> ',token);
        const privateKey = fs.readFileSync('./cert/tokenkey.pem', 'utf8');
        jwt.verify(token, privateKey, { algorithm: 'HS256' }, (err, user) => {
          err ? resolve(err) : resolve(user);
        });
      } else {
        // return false
        resolve(false);
      }
    });
  },
}; //end tools

const backurl =
  'mongodb://MTR_amd298374_kdDreF:uUeuEPjdh8398@172.26.13.6:27017/keebus?&authSource=admin';

//console.log(chalk.keyword('lime')(`Server connected on PORT ${PORT} for ${DBserver}!`));

function scheduleReconnect(thiurl = url, backup = false) {
  if (mongoReconnecting) return;
  mongoReconnecting = true;
  connMongoDB = false;
  if (!backup) db = null;
  // Tear down the stale client so listeners/sockets don't pile up.
  if (mongoClient) {
    try {
      mongoClient.close(true, () => {});
    } catch (e) {
      /* ignore close errors on a dead client */
    }
    mongoClient = null;
  }
  console.log(
    chalk.yellow(
      `MongoDB reconnect scheduled in ${MONGO_RECONNECT_DELAY_MS}ms`,
    ),
  );
  setTimeout(() => {
    mongoReconnecting = false;
    connectionPool(thiurl, backup);
  }, MONGO_RECONNECT_DELAY_MS);
}

function connectionPool(thiurl = url, backup = false) {
  MongoClient.connect(
    thiurl,
    {
      poolSize: 32,
      useNewUrlParser: true,
      useUnifiedTopology: true,
    },
    async (err, client) => {
      tools.checkAtomic(true);

      if (err === null) {
        if (!backup) mongoClient = client;
        !backup ? (db = client.db('keebus')) : (dbbackup = client.db('keebus'));
        console.log(
          chalk.keyword('lime')(thiurl.substring(thiurl.indexOf('@') + 1)),
        );
        connMongoDB = true;
        // Recover automatically if the underlying connection drops.
        if (!backup) {
          client.on('close', () => {
            console.log(chalk.red('MongoClient connection closed'));
            scheduleReconnect(thiurl, backup);
          });
          client.on('error', (e) => {
            console.log(chalk.red('MongoClient error: ' + e));
            scheduleReconnect(thiurl, backup);
          });
          client.on('topologyClosed', () => {
            console.log(chalk.red('MongoClient topology closed'));
            scheduleReconnect(thiurl, backup);
          });
        }
        if (!backup && db) {
          const analyticsIdx = { site: 1, page: 1, createdAt: -1 };
          db.collection(ANALYTICS_COLL.visit).createIndex(
            analyticsIdx,
            (err) => {
              if (err) console.log('analytics_visits index error:', err);
            },
          );
          db.collection(ANALYTICS_COLL.download).createIndex(
            { site: 1, page: 1, fileName: 1, createdAt: -1 },
            (err) => {
              if (err) console.log('analytics_downloads index error:', err);
            },
          );
          db.collection('analytics_counters').createIndex(
            { site: 1 },
            { unique: true },
            (err) => {
              if (err) console.log('analytics_counters index error:', err);
            },
          );
          maybeStartIntelligencePolling();
        }
        // const opUnit = '110100004';
        //  console.log('finding records for ::::: ', opUnit);
        //   keebus.getElemRecords('kvalues_010',opUnit,{"k": "IL0","v":{$gte: 200000}});
        //  keebus.removeRecord('kvalues_010',opUnit,{"k": "IL0","v":{$gte: 200000}});
        //  keebus.removeRecord('kvalues_010',opUnit,{"k": "IL0","v":{$gte: 200000}});
      } else {
        //fs.appendFile('server.js','//MongoDB crashed on:'+ new Date() + '\n', function (err) {});
        console.log(chalk.red(`${thiurl} FAILED!`));
        // Don't give up: keep retrying so a late/temporarily-down Mongo recovers.
        scheduleReconnect(thiurl, backup);
      }
    },
  );
  //return db
}

connectionPool(url);
// connectionPool(backurl,true);

// Watchdog: detect a dead/null primary connection and trigger a reconnect.
setInterval(() => {
  if (mongoReconnecting) return;
  if (!db) {
    scheduleReconnect(url, false);
    return;
  }
  try {
    db.command({ ping: 1 }, (err) => {
      if (err) {
        console.log(chalk.red('MongoDB ping failed: ' + err));
        scheduleReconnect(url, false);
      }
    });
  } catch (e) {
    console.log(chalk.red('MongoDB ping threw: ' + e));
    scheduleReconnect(url, false);
  }
}, MONGO_WATCHDOG_INTERVAL_MS);

// Keep the process alive when a request hits Mongo during the null-db /
// reconnect window: those rejections would otherwise crash the whole server.
process.on('unhandledRejection', (reason) => {
  console.log(
    chalk.red(
      'unhandledRejection: ' + (reason && reason.stack ? reason.stack : reason),
    ),
  );
});

let mailOptions = { from: '"Keebus"<mail@keebus.com>' }; //, to:'vicent@ibanyez.com', subject: 'Hello', text: 'Hello world', html: '<b>Hello world ✅ ⚡</b>'};
let prevnClients = 0;
let numRequest = 0;

//let idDevice = 1;
console.log(chalk.yellow(`Keebus Server: ${conn.version}`));
// app.set('views', __dirname + '/views'); //like partial static

if (RESTART_ALERT) {
  transporter.sendMail(
    {
      from: '"Keebus"<info@keebus.com>',
      to: 'info@keebus.com',
      subject: 'Keebus re-starting',
      text:
        'AWS server connection re-started at: ' +
        tools.timeConverter(Date.now() + (tools.DST ? 7200000 : 3600000)),
    },
    function (err, info) {
      !err
        ? console.log(chalk.yellow('email message sent: ' + info.response))
        : console.log('email error: ', err);
    },
  );
}

app.post('/session_id', function (req, res, next) {
  console.log('req', req.body);
  // console.log(sess_pool)
  res.status(200).send(req.sessionID);
});
app.get('/session_id', function (req, res, next) {
  //res.status(200).send(sess_pool);
  res.status(200).send(req.sessionID);
});

app.get('/session_redirect', function (req, res) {
  const q = req.query;
  //  if (req.session.user!='0') res.redirect(str); else res.redirect('/login');
  res.redirect('/login');
});

//https://keebus.pro/delay/?t=2000
app.get('/delay', function (req, res) {
  // io.emit('UDPlive',{'idDevice':10000}); //just socket test here :)
  let ms = req.query.t;
  ms = ms > 5000 || isNaN(ms) ? 500 : parseInt(ms); //default 500ms
  setTimeout(() => res.status(200).send({ delay: ms }), ms);
});

// app.get('/udp', function(req,res){
//     console.log('udp')
//     request('http://keebus.pro:50900/getRedisObj?key=' + req.query.key, (error, response, data)=> {
//        console.log('udp data',data)
//        if (error) res.status(200).send(error); else     res.status(200).send(data);
//     })
// })

// ws.cell(3, 1)
//   .bool(true)
//   .style(style)
//   .style({font: {size: 14}});

// https://www.npmjs.com/package/excel4node
app.post('/xls', function (req, res) {
  const objs = req.body;
  // console.log('objs::::::',objs)
  const wb = new xl.Workbook();
  const ws = wb.addWorksheet('Sheet 1');
  const defStyle = wb.createStyle({
    font: {
      color: '#0800FF',
      size: 12,
      bold: false,
    },
    // numberFormat: '$#,##0.00; ($#,##0.00); -',
  });

  objs.forEach((obj) => {
    if (obj.n + 0 == obj.n) ws.cell(obj.c[0], obj.c[1]).number(obj.n);
    else
      obj.style !== undefined
        ? ws
            .cell(obj.c[0], obj.c[1])
            .string(obj.n)
            .style(obj.style || defStyle)
        : ws.cell(obj.c[0], obj.c[1]).string(obj.n);
  });
  //   .formula('A1 + B1')
  //   .style({font: {bold: true}});
  // wb.write('Excel1.xlsx'); // save at server

  wb.write('ExcelFile.xlsx', res);
});

app.use(
  session({
    secret: 'sesSecr_1098',
    //proxy: true,
    resave: true,
    saveUninitialized: true,
    cookie: { maxAge: 60000 },
  }),
);

app.post('/authlogin', function (req, res) {
  //const q = req.query;
  const q = req.body;
  let ssl = req.query.ssl;
  let d = new Date();
  let n = d.getTime();
  let ip = req.ip.split('ffff:');
  //if (connMongoDB) {
  console.log(chalk.cyan('Call from POST ::: /authlogin'));
  console.log('---- q ', q);
  if (ssl == 'true') {
    ssl = true;
    console.log(chalk.blue.yellow('ssl', ssl));
  }
  //if (q.fields!=='' && q.fields!='undefined') selObj[q.fields] = 1;

  keebus.getRecords(
    'users',
    { name: q.name, password: q.password },
    '',
    0,
    -1,
    (rq, rs) => {
      console.log('authloggin', rs);
      rs = rs[0] || {};
      if (rs.enabled) {
        req.session.auth = true;
        req.session.name = rs.name;
        req.session.comp = rs.company;
        req.session.role = rs.role;
        req.session.image = rs.image;
        req.session.keepalive = rs.keepalive;
        //  console.log(req.session.comp, authorizer['020']);
        let insider =
          authorizer[req.session.comp] !== undefined &&
          authorizer[req.session.comp].indexOf(ip[1]) != -1
            ? true
            : false;
        req.session.insider = insider;
        if (ssl)
          req.session.ssl = cryptr.encrypt(
            `${rs.name}_${rs.company}_${rs.role}_${n}_${rs.keepalive}_${insider}`,
          );
      } else {
        req.session.auth = false;
      }
      res.status(200).send(req.session);
    },
  );
  //} else {
  // res.status(200).send([]);
  // }
});

app.get('/ssl', function (req, res) {
  //auth checker with encrypted users value
  const q = req.query;
  let ip = req.ip.split('ffff:');
  console.log(chalk.blue.yellow('Call from GET /ssl'));
  if (q.ssl != null && q.ssl !== undefined && q.ssl.length > 2) {
    try {
      const insider =
        authorizer[q.ssl] !== undefined &&
        authorizer[q.ssl].indexOf(ip[1]) != -1
          ? true
          : false;
      res.status(200).send({ check: insider });
    } catch (error) {
      res.status(200).send({ error: true });
    }
  } else {
    res.status(200).send({ error: true });
  }
});

// app.get('/webapps/oee*.html', function(req, res, next) {
//   // console.log('req.url------------',req.url);
// //   console.log(chalk.yellow(req.query.u));
// //   console.log(chalk.yellow(req.query.ssl));
//   // let ip = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
//    let ip = req.ip.split('ffff:');
//   // console.log('ip------------',ip);
//       if (typeof(req.query.ssl)!='undefined' && req.query.ssl.length > 8) {
//           checkSSL(req.query.ssl,function (cb){
//               if (!cb) res.redirect('/webapps/login.html'); else next();
//           })
//       } else {
//           res.redirect('/webapps/login.html')
//       }
// })

app.post('/authextender', (req, res) => {
  tools.isAuthorized(req, (data) => {
    if (data) {
      const privateKey = fs.readFileSync('./cert/tokenkey.pem', 'utf8');
      const token = jwt.sign(data, privateKey, {
        algorithm: 'HS256',
        expiresIn: 3600,
      }); //secs
      const verified = jwt.verify(
        token,
        privateKey,
        { algorithm: 'HS256' },
        (err, user) => user,
      );
      verified.token = token;
      res.send(verified);
    } else {
      res.send(false);
    }
  });
});

async function loginRoute(req, res) {
  const maxConsecutiveFailsByUsername = 100;
  const limiterConsecutiveFailsByUsername = new RateLimiterRedis({
    redis: clientRed,
    keyPrefix: 'login_fail_consecutive_username',
    points: maxConsecutiveFailsByUsername,
    duration: 60 * 60 * 3, // Store number for three hours since first fail
    blockDuration: 60 * 60, // Block for 60 minutes
  });

  const username = req.body.name;
  const rlResUsername = await limiterConsecutiveFailsByUsername.get(username);

  console.log('consumedPoints', rlResUsername && rlResUsername.consumedPoints);

  if (
    rlResUsername !== null &&
    rlResUsername.consumedPoints > maxConsecutiveFailsByUsername
  ) {
    const retrySecs = Math.round(rlResUsername.msBeforeNext / 1000) || 1;
    res.set('Retry-After', String(retrySecs));
    res.status(429).send('Too Many Requests');
  } else {
    const credentials = await checkCredentials(username, req.body.password);
    if (!credentials) {
      try {
        await limiterConsecutiveFailsByUsername.consume(username);
        res.status(200).send(false);
      } catch (rlRejected) {
        if (rlRejected instanceof Error) {
          throw rlRejected;
        } else {
          const obj = {
            IP: req.headers['x-real-ip'] || req.connection.remoteAddress,
            date: tools.timeConverter(Date.now()),
            username,
            password: req.body.password,
          };
          keebus.insertRecord('excesslogin', obj, (e) =>
            console.log(e.insertedId),
          );

          transporter.sendMail(
            {
              from: '"Keebus"<info@keebus.com>',
              to: 'info@keebus.com',
              subject: 'Keebus alert - excess login attempts!',
              text: `IP: ${
                req.headers['x-real-ip'] || req.connection.remoteAddress
              } - USER: ${username} - DATE: ${tools.timeConverter(Date.now())}`,
            },
            function (err, info) {
              !err
                ? console.log(
                    chalk.yellow('Email message sent: ' + info.response),
                  )
                : console.log('email err: ', err);
            },
          );

          res.set(
            'Retry-After',
            String(Math.round(rlRejected.msBeforeNext / 1000)) || 1,
          );
          res.status(429).send('Too Many Requests');
        }
      }
    }

    if (credentials) {
      if (rlResUsername !== null && rlResUsername.consumedPoints > 0) {
        // Reset on successful authorisation
        await limiterConsecutiveFailsByUsername.delete(username);
      }
      console.log('::: authorised');
      res.send(credentials);
    }
  }
}

async function checkCredentials(name, password) {
  const rs = await keebus.getRecordsMapProm(
    'users',
    { name: name, password: password },
    { gifsped: 0, password: 0 },
    1,
    -1,
  );
  if (rs[0] && rs[0].enabled) {
    rs.auth = true;
    const privateKey = fs.readFileSync('./cert/tokenkey.pem', 'utf8');
    const token = jwt.sign(rs[0], privateKey, {
      algorithm: 'HS256',
      expiresIn: EXP_HOURS * 3600,
    }); //secs
    const verified = jwt.verify(
      token,
      privateKey,
      { algorithm: 'HS256' },
      (err, user) => user,
    );
    verified.token = token;
    return verified;
  } else {
    return false;
  }
}

app.post('/log', async (req, res) => {
  try {
    await loginRoute(req, res);
  } catch (err) {
    res.status(500).end();
  }
});

// app.use(express.static(__dirname + '/public'));
app.use(require('morgan')('dev'));

const keebus = {
  IsJsonString: function (str) {
    try {
      JSON.parse(str);
    } catch (e) {
      return false;
    }
    return true;
  },
  getUnixTimeObjectId: function (_id) {
    let tm = _id.toString().substring(0, 8);
    return parseInt(tm, 16);
  },
  getDateObjectId: function (_id) {
    return new Date(this.getUnixTimeObjectId(_id) * 1000);
  },
  objectIdFromDate: function (date) {
    if (typeof date == 'string') date = new Date(date);
    let strTime =
      Math.floor(date.getTime() / 1000).toString(16) + '0000000000000000';
    return ObjectId(strTime);
    //return consObjectId; //{ _id: { $gt: objectIdFromDate('2013-11-01') } }
  },
  dateFromObjectId: function (objectId) {
    return new Date(parseInt(objectId.substring(0, 8), 16) * 1000);
  },
  getCollectionSize: (collection, cb) => {
    try {
      const thisStats = function (db) {
        db.collection(collection).stats(function (err, res) {
          return cb({
            collection: collection,
            size: Math.round(res.size / 1048576) + 'Mb',
          });
        });
      };
      // MongoClient.connect(url, function(err, db) {
      //     thisStats(db, function() { db.close(); });
      // })
      thisStats(db, function () {});
    } catch (e) {
      connMongoDB = false;
      connectionPool();
      keebus.pushMsg('Keebus alert', 'MongoClient reconnection!');
      console.log('error - new connectionPool: ' + e);
    }
  },
  getDBCollections: (cb) => {
    try {
      const stats = [];
      const thisStats = function (db) {
        db.listCollections().toArray(function (err, collInfos) {
          //console.log(collInfos);
          return cb(collInfos);
        });
        //console.log(collInfos);
        // let collectionNames = db.getCollectionNames(), stats = [];
        // collectionNames.forEach(function (n) { stats.push(db[n].stats()); });
        // stats = stats.sort(function(a, b) { return b['size'] - a['size']; });
        // for (let c in stats) { print(stats[c]['ns'] + ": " + stats[c]['size'] + " (" + stats[c]['storageSize'] + ")"); }
      };
      MongoClient.connect(url, function (err, client) {
        const db = client.db('keebus');
        thisStats(db, () => client.close());
      });
    } catch (e) {
      console.log('getDBCollections error: ' + e);
    }
  },
  insertRecord: function (collection, obj, cb) {
    try {
      if (!obj) {
        cb(false);
        return;
      }
      if (obj._id !== undefined) obj._id = ObjectId(obj._id);
      db.collection(collection).insertOne(obj, function (err, res) {
        //  console.log('res',res.insertedId)
        console.log(
          chalk.yellow(`${res.insertedId} INSERTED in MAIN: ${collection}`),
        );
        cb(res.insertedId);
      });
    } catch (e) {
      console.log('insertRecord failed: ', e);
    }
  },
  upsertRecord: function (collection, query, data, cb) {
    try {
      if (data._id !== undefined) data._id = ObjectId(data._id);
      db.collection(collection).replaceOne(
        query,
        data,
        { upsert: true },
        function (err, res) {
          console.log(chalk.yellow('Document UPSERTED in: ' + collection));
          cb(res.result);
        },
      );
    } catch (e) {
      console.log('upsertRecord failed: ', e);
    }
  },
  insertRecordOnBackup: function (collection, obj, cb) {
    try {
      if (!obj) {
        cb(false);
        return;
      }
      if (!dbbackup) {
        console.log('insertRecordOnBackup skipped: backup DB not connected');
        cb(false);
        return;
      }
      if (obj._id) obj._id = ObjectId(obj._id);
      if (obj.idTime !== undefined) obj.idTime = new Date();

      dbbackup.collection(collection).insertOne(obj, function (err, res) {
        console.log('err', err);
        console.log(
          chalk.yellow(`${res.insertedId} INSERTED in BACKUP: ${collection}`),
        );
        console.log('res insertedId', res.insertedId);
        cb(res.insertedId);
      });
    } catch (e) {
      console.log('insertRecord failed: ', e);
    }
  },
  updateOneRecord: function (collection, select, set, cb) {
    try {
      console.log('select :::::::::', select);
      if (select._id) select = { _id: ObjectId(select._id) };
      db.collection(collection).updateOne(
        select,
        { $set: set },
        function (err, res) {
          //console.log(set);
          if (res !== undefined) {
            if (parseInt(res.result.nModified) === 1) {
              console.log(
                chalk.yellow('One document UPDATED in ' + collection),
              );
            }
            cb(res.result);
          } else {
            console.log(chalk.red('Document NOT FOUND!'));
            cb({});
          }
        },
      );
    } catch (e) {
      console.log('updateOneRecord failed!');
    }
  },
  updateRecords: function (collection, select, set, cb) {
    try {
      db.collection(collection).updateMany(
        select,
        { $set: set },
        function (err, res) {
          console.log(chalk.yellow('Documents UPDATED in ' + collection));
          console.log(set);
          cb(res.result);
        },
      );
    } catch (e) {
      console.log('updateRecords failed!');
    }
  },
  duplicateDoc: (collection, id, cb) => {
    console.log(collection, id);
    db.collection(collection)
      .find({ _id: ObjectId(id) })
      .forEach(function (doc) {
        const newDoc = doc;
        delete newDoc._id;
        db.collection(collection).insertOne(newDoc, (err, res) => {
          cb(!err ? res.insertedId : false);
        });
      });
  },
  distincts: (collection, field) => {
    return db.collection(collection).distinct(field);
  },
  getRecords: (
    collection,
    query = {},
    project = {},
    limit = 1,
    sort = 1,
    cb,
  ) => {
    try {
      if (sort == 1) sort = { _id: 1 };
      else if (sort == -1 || sort == '') sort = { _id: -1 };
      //console.log('query :::::->',query)
      db.collection(collection)
        .find(query)
        .project(project)
        .sort(sort)
        .limit(limit)
        .toArray(function (err, res) {
          cb(null, res);
        });
    } catch (e) {
      console.log('getRecords failed!');
    }
  },
  getRecordsMap: (
    collection,
    query = {},
    project = {},
    limit = 1,
    sort = 1,
    cb,
  ) => {
    try {
      if (parseInt(sort) === 1) sort = { _id: 1 };
      else if (sort === -1 || sort === '') sort = { _id: -1 };
      console.log('query :::::->', query);
      const qobj = {};
      let queryItems = 0;
      Object.entries(query).forEach(([key, value]) => {
        if (key !== 'range') qobj[key] = value;
        queryItems++;
      });
      if (query.range)
        qobj._id = {
          $gte: ObjectId(query.range[0]),
          $lte: ObjectId(query.range[1]),
        };
      if (queryItems === 1 && qobj._id) qobj._id = ObjectId(qobj._id);

      db.collection(collection)
        .find(qobj)
        .project(project)
        .sort(sort)
        .limit(limit)
        .toArray((err, res) => {
          //console.log('result ::::::: ',res)
          !err ? cb(null, res) : cb(null, err);
        });
    } catch (e) {
      console.log('getRecordsMap failed!');
    }
  },
  getRecordsMapProm: (
    collection,
    query = {},
    project = {},
    limit = 1,
    sort = 1,
  ) => {
    return new Promise((resolve, reject) => {
      try {
        if (sort == 1) sort = { _id: 1 };
        else if (sort == -1 || sort == '') sort = { _id: -1 };
        //console.log('query :::::->',query)
        db.collection(collection)
          .find(query)
          .project(project)
          .sort(sort)
          .limit(limit)
          .toArray((err, res) => {
            //console.log('inner res::: ',res)
            !err ? resolve(res) : resolve(err);
          });
      } catch (e) {
        reject(e);
      }
    });
  },
  objectIdToDate: (objectIdStr) => {
    return new ObjectId(objectIdStr).getTimestamp();
  },
  getRecordbyParam(q, cb) {
    let obj = {
      avg: 0,
      dataset: [], //dataset: [[],[]] //for two arrays
    };
    let sum = 0,
      n = 0;
    let sort = { _id: -1 };
    const userReverse = q.reverse || false;
    let needReverse = false;
    const preferFresh =
      q.preferFresh === true ||
      String(q.preferFresh).toLowerCase() === 'true' ||
      String(q.preferFresh) === '1';
    q.idDevice = String(q.idDevice);
    const limit = parseInt(q.limit) || 14400; //10 days
    const collection = 'kvalues_' + q.idDevice.substring(2, 5);
    const objq = {
      query: {
        idDevice: q.idDevice,
        _id: {
          $lte: ObjectId(
            q.a || tools.objectIdFromEpoch(Math.floor(Date.now() / 1000) + 120),
          ),
        },
      },
      projection: { projection: { reads: { $elemMatch: { k: q.param } } } },
    };
    if (q.b !== undefined) {
      objq.query._id['$gte'] = ObjectId(q.b);
      if (preferFresh) {
        // Fetch newest first to ensure we include the latest values within the window,
        // then reverse before returning to keep ascending time order
        sort = { _id: -1 };
        needReverse = true;
      } else {
        // Legacy behavior: ascending by _id within the window
        sort = { _id: 1 };
        needReverse = false;
      }
    }

    // console.log('date b',this.objectIdToDate(q.b))
    // console.log('date a',this.objectIdToDate(q.a))

    // console.log('q',q)

    // console.log('objq',objq)
    // console.log('objq',objq.projection.projection.reads)
    db.collection(collection)
      .find(objq.query, objq.projection)
      .sort(sort)
      .limit(limit)
      .toArray((error, ret) => {
        // console.log('ret',ret)

        if (ret[0] !== undefined && ret[0].reads !== undefined && !error) {
          ret.forEach((m) => {
            if (m.reads !== undefined) {
              let yval = m.reads[0].v || 0;
              obj.dataset.push([1e3 * keebus.getUnixTimeObjectId(m._id), yval]);
              sum += parseFloat(yval);
              n++;
            }
          });

          if (obj.dataset.length > 1) {
            if (needReverse || userReverse) obj.dataset.reverse();
            if (parseInt(q.smp) > 1 && obj.dataset.length > 64)
              obj.dataset = simplify(obj.dataset, parseInt(q.smp), false); // &smp=1 simplify()
            obj.avg = Math.round(sum / n);
          }

          if (limit == 1 && obj.dataset && obj.dataset.length > 0)
            obj = obj.dataset[0];

          cb(obj);
          //    res.status(200).send(obj)
        } else {
          //  res.status(200).send({avg: 0,dataset: [[now,0],[now+1000,0],[now+2000,0]]})
          cb({
            avg: 0,
            dataset: [
              [now, 0],
              [now + 1000, 0],
              [now + 2000, 0],
              [now + 3000, 0],
              [now + 4000, 0],
            ],
          });
        }
      });
  },
  getRecordsParams(q, cb) {
    q.idDevice = q.idDevice + '';
    const wanted = q.params || ['IL0', 'PW0', 'PF0', 'KW0', 'KR0'];
    const limit = parseInt(q.limit) || 14400; //10 days
    const collection = 'kvalues_' + q.idDevice.substring(2, 5);
    const query = {
      idDevice: q.idDevice,
      _id: {
        $lte: ObjectId(
          q.a || tools.objectIdFromEpoch(Math.floor(Date.now() / 1000) + 120),
        ),
      },
    };
    let sort = { _id: 1 };
    if (q.b !== undefined) {
      query._id['$gte'] = ObjectId(q.b);
      sort = { _id: 1 };
    }

    db.collection(collection)
      .find(query, { projection: { reads: 1 } })
      .sort(sort)
      .limit(limit)
      .toArray((error, ret) => {
        let obj = {};
        let tmp = {};

        wanted.forEach((w) => {
          tmp[w] = [];
          obj[w] = [];
        });

        if (ret[0] !== undefined && ret[0].reads !== undefined && !error) {
          ret.forEach((b) => {
            wanted.forEach((w) => {
              let paramv = b.reads.filter((f) => f.k === w)[0];
              if (paramv !== undefined)
                tmp[w].push([keebus.getUnixTimeObjectId(b._id), paramv.v]);
            });
          });
          wanted.forEach((w) => {
            obj[w].push(tmp[w]);
          });
          cb(obj);
          obj = {};
          tmp = {};
        } else {
          cb(false);
        }
      });
  },
  getMultiSingleRecords(q, cb) {
    let qsa = q.points || [0];
    if (q.recordNow) qsa.push(Math.floor(Date.now() / 1000));
    // console.log('qsa',qsa)
    const arryFnc = [];
    qsa.forEach((item) => {
      arryFnc.push((callback) =>
        //db.collection(q.collection).findOne({'idDevice': q.idDevice,'_id': {$lte: ObjectId(tools.objectIdFromEpoch(item) || 0 ) }},null, (err,ret) => ret!==undefined ? callback(null, ret) : callback(null, false)))
        db
          .collection(q.collection)
          .find(
            {
              idDevice: q.idDevice,
              _id: { $lte: ObjectId(tools.objectIdFromEpoch(item) || 0) },
            },
            null,
          )
          .sort({ _id: -1 })
          .limit(1)
          .toArray((err, ret) =>
            ret !== undefined ? callback(null, ret[0]) : callback(null, false),
          ),
      );
    });
    async.parallel(arryFnc, (err, res) => {
      //console.log('async res', res)
      cb(res);
    });
  },
  // readInterval(q,callback){
  //     const limit = parseInt(q.limit) || 1440*30;
  //     if (q.unit!==undefined) {
  //         q.company = q.unit.substring(2, 5);
  //         const collection = 'kvalues_' + q.company;
  //         const idUnit = q.unit || '110100001';
  //         const reads = (q.param===undefined) ? {idTime:1,reads:1,_id:0} : {idTime:1,'reads':{$elemMatch: {'k': q.param.toUpperCase()}},_id:1};
  //         let sort = 1;
  //         const query = {'idDevice': idUnit};

  //     if (q.gte!==undefined) {
  //         if (!isNaN(Date.parse(q.gte))) q.gte = parseInt(Date.parse(q.gte) / 1000);
  //         if (q.gte > 1.5e9 && q.gte<5e9) q.gte = ObjectId(tools.objectIdFromEpoch(q.gte));
  //     }
  //     if (q.lte!==undefined) {
  //         if (!isNaN(Date.parse(q.lte))) q.lte = parseInt(Date.parse(q.lte) / 1000);
  //         if (q.lte > 1.5e9 && q.lte<5e9) q.lte = ObjectId(tools.objectIdFromEpoch(q.lte));
  //     }
  //     query._id = {$lte: q.lte, $gte: q.gte };
  //     sort = 1;

  //     this.getRecordsMap(collection,query,reads,limit,sort,(rq, rs)=> callback(rs))
  //   }else{
  //       q.error = true;
  //       callback(q);
  //   }
  // },
  readFromInterval(q, callback) {
    let limit = parseInt(q.limit) || 1;
    if (q.unit !== undefined) {
      q.company = q.unit.substring(2, 5);
      let collection = 'kvalues_' + q.company;
      let simpl = q.simplify || 0;
      let idUnit = q.unit || '110100001';
      let reads =
        q.param === undefined
          ? { idTime: 1, reads: 1, _id: 0 }
          : {
              idTime: 1,
              reads: { $elemMatch: { k: q.param.toUpperCase() } },
              _id: 0,
            };
      let sort = -1;
      let query = { idDevice: idUnit };
      //  if (q.dataset=='object') q.showObject = true;
      let dataset = false;
      let now = true;
      if (q.gte !== undefined) {
        now = false;
        if (!isNaN(Date.parse(q.gte)))
          q.gte = parseInt(Date.parse(q.gte) / 1000);
        if (q.gte > 1.5e9 && q.gte < 5e9) {
          // console.log('gte',q.gte);
          let gte = ObjectId(tools.objectIdFromEpoch(q.gte));
          sort = 1;
          limit = 1440 * 7;
          query._id = { $gte: gte };
          dataset = true;
        }
      }
      if (q.lte !== undefined) {
        now = false;
        if (!isNaN(Date.parse(q.lte)))
          q.lte = parseInt(Date.parse(q.lte) / 1000);
        if (q.lte > 1.5e9 && q.lte < 5e9) {
          // console.log('gte',q.lte);
          let lte = ObjectId(tools.objectIdFromEpoch(q.lte));
          sort = 1;
          limit = 1440 * 7;
          query._id = { $lte: lte };
          dataset = true;
        }
      }
      if (q.gte !== undefined && q.lte !== undefined) {
        query._id = { $lte: q.lte, $gte: q.gte };
        sort = 1;
      }

      //   console.log(chalk.blue.cyan('Call to GET api READ')); //'reads':{$elemMatch: {'k': q.param}}
      this.getRecordsMap(
        collection,
        query,
        reads,
        limit,
        sort,
        function (rq, rs) {
          //'reads.v':1
          //console.log('rs.reads ----> ',rs.reads);
          if (
            ((rs[0] === undefined || rs[0].reads === undefined) && !now) ||
            ((rs === undefined || rs.reads === undefined) && now)
          ) {
            //if (rs[0]===undefined || rs[0].reads===undefined) {
            callback([]);
          } else {
            if (dataset) {
              let data = [];
              rs.forEach((item) =>
                data.push([
                  parseInt(Date.parse(item.idTime) / 1000),
                  item.reads[0].v,
                ]),
              );
              if (!isNaN(simpl) && simpl > 0 && simpl < 256)
                callback(simplify(data, parseInt(simpl), false));
              //res.status(200).send(simplify(data, parseInt(simpl), false));
              else callback(data);
            } else {
              callback(rs);
            }
          }
        },
      );
    } else {
      q.error = true;
      callback(q);
    }
  },
  getElemRecords: function (collection, idDevice, elemMatch) {
    try {
      db.collection(collection)
        .find({
          idDevice: idDevice,
          reads: {
            $elemMatch: elemMatch,
          },
          //$elemMatch: elemMatch
        })
        .sort({ _id: -1 })
        .limit(1)
        .toArray((err, res) => {
          console.log(res[0]);
          console.log(
            chalk.keyword('orange')(
              'Records for id:' + idDevice + ' n: ' + res,
            ),
          );
        });
    } catch (e) {
      console.log('find elem records failed!', e);
    }
  },
  removeDocs: (collection) => {
    try {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      //console.log(d.toISOString());

      db.collection(collection).deleteMany(
        { idTime: { $lt: new Date(d.toISOString()) } },
        (err, res) => {
          console.log('Docs REMOVED ' + res.result.n);
        },
      );
    } catch (e) {
      console.log('remove Records failed!');
    }
  },
  removeRecord: function (collection, idDevice, elemMatch) {
    try {
      db.collection(collection).deleteOne(
        {
          idDevice: idDevice,
          reads: {
            $elemMatch: elemMatch,
          },
        },
        function (err, res) {
          console.log(
            chalk.keyword('orange')(
              'Record REMOVED for id:' + idDevice + ' n: ' + res.result.n,
            ),
          );
        },
      );
    } catch (e) {
      console.log('removeRecord failed!');
    }
  },
  removeRecords: function (collection, idDevice, elemMatch) {
    try {
      db.collection(collection).deleteMany(
        {
          idDevice: idDevice,
          reads: {
            $elemMatch: elemMatch,
          },
        },
        function (err, res) {
          console.log(
            chalk.keyword('orange')(
              'Records REMOVED for id:' + idDevice + ' n: ' + res.result.n,
            ),
          );
        },
      );
    } catch (e) {
      console.log('removeRecords failed!');
    }
  },
  preCheckEntryKey: function (obj, keys) {
    let res = 0;
    //console.log(obj);
    for (let i = 0; i < keys.length; i++) {
      let key = keys[i];
      //console.log('key: ' + key);
      if (obj.hasOwnProperty(key)) {
        if (obj[key].length < 2) res++; //minimum lenght for keys should be 3!!!
      } else {
        res++;
      }
    }
    if (res > 0) return false;
    else return true;
  },
  //   requestCurrencyWatcher: function(){
  //       let self = this;
  //       request.get({
  //           uri: "http://www.keebus.co/vip/currencyWatcher/checker.php",
  //           timeout: 5000
  //         }, function(err, httpResponse, body) {
  //           if (!err && body) {
  //             if(self.IsJsonString(body)) console.log(JSON.parse(body)); else console.log('JSON error on currencyWatcher!');
  //         } else {
  //           console.log("Error on currencyWatcher request!");
  //         }
  //       }); // . temp currencyWatcher parasite
  //   },

  // pushMsg: function (title, msg){
  //   //  pushobj = new Pushover({ token: "agx4pzg6p6o9ft9zsws3in8er5w5w6",user: "umLRXk5PVBa7dWuxK4n2ye6dyDUyZF" });
  //        pushobj.send(title, msg, function (err, res){ (err) ? console.log(err) : console.log(res.status) })
  //   }
};
//remove errors
// if (connMongoDB) keebus.removeRecords('kvalues_010','110100001',{"k": "IL0","v":{$gte: 2000}});

//call on front-end to dowload
// app.get('/course/:name/:id/download'),
app.get('/xls_', function (req, res) {
  const data = [
    [1, 2, 3, 4],
    [true, false, null, 'saaheetjs'],
    ['foo', 'bar', new Date('2014-02-19T14:30Z'), '0.3'],
    ['baz', null, 'qux'],
  ];
  let buffer = xlsx.build([{ name: 'mySheetName', data: data }]); // Returns a buffer
  console.log(buffer);
  // write at server
  // fs.writeFile("temp.xlsx", buffer, err => {
  //     if (err!==null) console.log("Error written")
  // });

  let name = 'xlsfile';
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
  res.setHeader('Content-Disposition', `attachment; filename=${name}.xlsx`);
  res.setHeader('Content-Length', buffer.length);
  res.send(buffer);
});

//https://mongodb.github.io/node-mongodb-native/api-generated/collection.html database operations!
app.get('/kbcollections', function (req, res) {
  try {
    keebus.getDBCollections(function (fb) {
      res.status(200).send(fb);
    });
  } catch (e) {
    console.log('Error on stats: ', e);
    res.status(200).send(e);
  }
});

app.get('/kbstats', function (req, res) {
  //console.log('req',req.query);
  const q = req.query;
  let collection = q.collection;
  if (collection === undefined) collection = 'kvalues_009';
  try {
    keebus.getCollectionSize(collection, function (fb) {
      console.log(fb);
      res.status(200).send(fb);
    });
  } catch (e) {
    console.log('Error on stats: ', e);
    res.status(200).send(e);
  }
});

// app.get('/connections', function (req, res) {
//       keebus.getConnections(res);
//       res.status(200).send(keebus.getConnections());
// });

app.route('/recordsAuth').post(function (req, res, next) {
  const q = req.body;
  // console.log('body',q)
  const ip = req.headers['x-real-ip'] || req.connection.remoteAddress;
  console.log('ip recordsAuth ::::', ip);

  tools.isAuthorized(req, (rs) => {
    console.log('isAuthorized: ', rs.email);
    if (!rs) {
      res.status(200).send(false);
    } else {
      keebus.getRecordsMap(
        q.collection,
        q.query,
        q.projection,
        parseInt(q.limit),
        q.sort,
        (rq, rs) => {
          if (q.cacheID !== undefined) tools.setRedisSync(q.cacheID, rs);
          // console.log('===============',rs.length)
          res.status(200).send(rs);
        },
      );
    }
  });
});

// app.get("/api/deleteTweets", async (req,res) => {
//     deleteTweets();
//     res.status(200).send(true)
// })

app.post('/spark', async (req, res) => {
  console.log('=== /spark ENDPOINT CALLED ===');
  // console.log('Request body:', JSON.stringify(req.body, null, 2));
  // console.log('Request headers:', JSON.stringify(req.headers, null, 2));

  const auth = await tools.isAuthorizedPromise(req);
  // console.log('Authorization result:', auth);

  const token = altTokenUnits.includes(req.body.id)
    ? altTokenParticle
    : tokenParticle;
  console.log('Device ID:', req.body.id);
  console.log('Using alt token:', altTokenUnits.includes(req.body.id));

  if (auth === false || req.body.id === undefined) {
    console.log('AUTH FAILED or ID UNDEFINED - Sending false');
    // console.log('  auth:', auth);
    // console.log('  req.body.id:', req.body.id);
    res.status(200).send(false);
  } else {
    if (req.body.fn !== undefined) {
      // Check if fn is 'setEvents' - use /config endpoint instead
      if (req.body.fn === 'config') {
        const url = `${particleAPI}/${req.body.id}/config?access_token=${token}`;
        console.log('=== CALLING PARTICLE CONFIG (config) ===');
        console.log('URL::::::::', url);
        console.log('Config data:', JSON.stringify(req.body.arg, null, 2));

        request(
          {
            method: 'POST',
            url: url,
            headers: {
              accept: 'application/json',
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            form: req.body.arg,
          },
          (err, rs) => {
            if (err) {
              console.log('ERROR calling Particle config:', err);
              res.status(200).send(err);
            } else {
              console.log(
                'SUCCESS - Particle config response status:',
                rs.statusCode,
              );
              console.log('Response body POST:', rs.body);
              res.status(200).send(rs.body);
            }
          },
        );
      }
    } else {
      const url = `${particleAPI}/${req.body.id}/?access_token=${token}`;
      console.log('=== GETTING DEVICE INFO ===');
      console.log('URL:', url);

      request(
        {
          method: 'GET',
          url: url,
          headers: {
            accept: 'application/json',
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        },
        (err, rs) => {
          if (err) {
            console.log('ERROR getting device info:', err);
            res.status(200).send(err);
          } else {
            console.log('Device info response status:', rs.statusCode);
            console.log('Raw response body GET:', rs.body);

            try {
              const resp = JSON.parse(rs.body);
              console.log('Parsed response:', JSON.stringify(resp, null, 2));

              const result = {
                connected: resp.connected || false,
                cellular: resp.cellular,
                last_heard: resp.last_heard,
              };
              console.log('Sending result:', JSON.stringify(result, null, 2));
              res.status(200).send(JSON.stringify(result));
            } catch (parseErr) {
              console.log('ERROR parsing response:', parseErr);
              res.status(200).send({ error: 'Failed to parse response' });
            }
          }
        },
      );
    }
  }
  console.log('=== /spark ENDPOINT COMPLETED ===\n');
});

//temp until better solution
app.post('/sparkins', async (req, res) => {
  const auth =
    req.headers &&
    typeof req.headers.authorization === 'string' &&
    req.headers.authorization === '0000027900812';
  const unit = (
    await keebus.getRecordsMapProm('units', { idDevice: req.body.id })
  )[0];

  if (!unit) {
    return res.status(200).send(false);
  }

  const deviceID = unit.deviceID;
  const token = altTokenUnits.includes(req.body.id)
    ? altTokenParticle
    : tokenParticle;

  if (auth === false || deviceID === undefined || unit.settingIsOver) {
    // must be set on DB record for unit
    res.status(200).send(false);
  } else {
    if (req.body.fn !== undefined) {
      console.log(
        `${particleAPI}/${deviceID}/${req.body.fn}/?access_token=${token}`,
      );

      request(
        {
          method: 'POST',
          url: `${particleAPI}/${deviceID}/${req.body.fn}/?access_token=${token}`,
          headers: {
            accept: 'application/json',
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          form: req.body.arg,
        },
        (err, rs) =>
          err ? res.status(200).send(err) : res.status(200).send(rs.body),
      );
    } else {
      request(
        {
          method: 'GET',
          url: `${particleAPI}/${deviceID}/?access_token=${token}`,
          headers: {
            accept: 'application/json',
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        },
        (err, rs) => {
          const resp = JSON.parse(rs.body);
          if (err) res.status(200).send(err);
          else
            res.status(200).send(
              JSON.stringify({
                connected: resp.connected || false,
                cellular: resp.cellular,
                last_heard: resp.last_heard,
              }),
            );
        },
      );
    }
  }
});

app.route('/postdata').get(function (req, res) {
  const q = req.query; //req.query for GET -> IMPORTANT!
  //const q = req.body; //req.body for POST -> IMPORTANT!
  console.log(q);
  if (keebus.preCheckEntryKey(q.select, ['idDevice']))
    keebus.updateOneRecord(q.collection, q.select, q.data, (e) =>
      res.status(200).send(e),
    );
});

app.route('/insertRecord').post(function (req, res) {
  const q = req.body;
  //console.log(q);
  try {
    if (q.collection !== undefined && q.data !== undefined) {
      keebus.insertRecord(q.collection, q.data, (e) => {
        res.status(200).send(e);
      });
    } else {
      res.status(200).send([{ inserted: false }]);
    }
  } catch (error) {
    res.status(200).send({ inserted: false });
  }
});

app.route('/insertRecordSmp').post(function (req, res) {
  const q = req.body;
  try {
    if (q.collection !== undefined && q.data !== undefined) {
      keebus.insertRecord(q.collection, q.data, (e) => {
        fs.appendFile(
          'logsstops.txt',
          'UTC ' +
            tools.timeConverter(new Date()) +
            ' - ' +
            q.collection +
            ' -> ' +
            JSON.stringify(q.data) +
            '\n',
          function (err) {
            console.log(err);
          },
        );
        res.status(200).send(e);
      });
    } else {
      res.status(200).send(false);
    }
  } catch (error) {
    fs.appendFile(
      'logsstops.txt',
      'UTC ' +
        tools.timeConverter(new Date()) +
        ' - INS ERROR : ' +
        JSON.stringify(q.data) +
        '\n',
      function (err) {
        console.log(err);
      },
    );
    res.status(200).send(false);
  }
});

app.post('/insertRecordOnBackup', function (req, res) {
  const q = req.body;
  //console.log(q);
  try {
    if (q.collection !== undefined && q.data !== undefined) {
      keebus.insertRecordOnBackup(q.collection, q.data, (e) => {
        res.status(200).send(e);
      });
    } else {
      res.status(200).send([{ inserted: false }]);
    }
  } catch (error) {
    res.status(200).send({ inserted: false });
  }
});

app.route('/upsertRecord').post(function (req, res) {
  const q = req.body;
  console.log(q);
  try {
    if (q.collection !== undefined && q.data !== undefined) {
      keebus.upsertRecord(q.collection, q.query, q.data, (e) => {
        console.log(e);
        res.status(200).send({ upserted: e.ok == 1 ? true : false });
      });
    } else {
      res.status(200).send({ upserted: false });
    }
  } catch (error) {
    res.status(200).send({ upserted: false });
  }
});

app.route('/updateRecord').post(function (req, res) {
  const q = req.body;
  console.log('update ==>:', q);
  try {
    if (q.collection && q.data) {
      keebus.updateOneRecord(q.collection, q.select, q.data, (e) => {
        //console.log(e);
        res
          .status(200)
          .send({ updated: parseInt(e.nModified) === 1 ? true : false });
      });
    } else {
      res.status(200).send({ updated: false });
    }
  } catch (error) {
    res.status(200).send({ updated: false });
  }
});

app.post('/updateRecords', function (req, res) {
  const q = req.body;
  console.log(q);
  // keebus.getRecordsMap( q.collection,q.select,{},8,-1, function(rq, rs) {
  //   // console.log(rs);
  //   res.status(200).send(rs);
  // })

  //res.status(200).send(q)

  try {
    if (q.collection !== undefined && q.data !== undefined) {
      console.log('collection', q.collection);
      console.log('select', q.select);
      console.log('data', q.data);

      keebus.updateRecords(q.collection, q.select, q.data, (e) => {
        console.log(e);
        res.status(200).send({ updated: e.ok == 1 ? true : false });
      });
    } else {
      res.status(200).send({ updated: false });
    }
  } catch (error) {
    res.status(200).send(error);
  }
});

//parsing POST request
app.post('/postdata', function (req, res) {
  let str = '';
  req.on('data', function (chunk) {
    str += chunk.toString();
  });
  req.on('end', function () {
    console.log(str);
    //let str = 'collection=alerts&select%5BidDevice%5D=110010004&select%5Bkey%5D=AI6&data%5Bways%5D=101';
    str = str.replace(/%5D/g, '');
    str = str.replace(/%5B/g, '.');
    let preobj = {};
    let obj = {};
    str.replace(/([^=&]+)=([^&]*)/g, function (m, key, value) {
      preobj[decodeURIComponent(key)] = decodeURIComponent(value);
    });
    for (let prop in preobj) {
      //console.log("preobj." + prop + " = " + preobj[prop]);
      if (prop.indexOf('.') == -1) {
        obj[prop] = preobj[prop];
      } else {
        let arr = prop.split('.');
        if (typeof obj[arr[0]] != 'object') obj[arr[0]] = {};
        obj[arr[0]][arr[1]] = preobj[prop];
      }
    }
    if (keebus.preCheckEntryKey(obj.select, ['idDevice']))
      keebus.updateOneRecord(obj.collection, obj.select, obj.data, (e) =>
        res.status(200).send(e),
      );
    //console.log('obj.select',obj.select);
  });
});

// https://keebus.pro/getDataAlert?idDevice=110010004&fields=comm
app.route('/getDataAlert').get(function (req, res, next) {
  let q = req.query;
  if (keebus.preCheckEntryKey(q, ['idDevice'])) {
    console.log(chalk.blue.cyan('Call to GET /getDataAlert'));
    // console.log(q);
    let selObj = { _id: 0 };
    if (q.fields !== '' && q.fields != 'undefined') selObj[q.fields] = 1;
    keebus.getRecordsMap(
      'units',
      { idDevice: q.idDevice },
      selObj,
      0,
      -1,
      function (rq, rs) {
        // console.log(rs);
        res.status(200).send(rs[0]);
      },
    );
  } else {
    res.status(200).send([]);
  }
});

app.post('/setRedisObj', async (req, res) => {
  // it should be async?
  tools.setRedisSync(req.body.key, req.body.obj);
  // setAsync(req.body.key, JSON.stringify(req.body.obj));
  res.status(200).send(true);
});

app.post('/getRedisObj', async (req, res) => {
  console.log('---------------- req', req.body);

  const rep = req.body.key !== undefined ? await getAsync(req.body.key) : false;
  console.log('rep', rep);

  res.status(200).send(JSON.parse(rep));
});

app.post('/aggMainAlerts', function (req, res) {
  req.body.idDevice = req.body.idDevice + '';
  const collection = 'kvalues_' + req.body.query.idDevice.substring(2, 5);
  console.log(req.body.query);
  db.collection(collection)
    .aggregate([
      {
        $match: req.body.query,
      },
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
    .toArray(function (err, rs) {
      err === null ? res.status(200).send(rs) : res.status(200).send([]);
    });
});

app.post('/unitsettings', function (req, res) {
  req.body.idDevice = req.body.idDevice + '';
  const collection = 'kvalues_' + req.body.idDevice.substring(2, 5);
  // db.collection('widgets').find({'idDevice':q.idDevice}).limit(1).toArray(function(err, rs) {
  db.collection(collection)
    .aggregate([
      {
        $match: { idDevice: req.body.idDevice },
      },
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
    .toArray(function (err, rs) {
      err === null ? res.status(200).send(rs) : res.status(200).send([]);
    });
});

// https://keebus.pro/getData?idDevice=110010004&tb=units
app.route('/getData').get(function (req, res, next) {
  const q = req.query;
  if (keebus.preCheckEntryKey(q, ['idDevice'])) {
    console.log(chalk.blue.cyan('Call to GET /getdata'));
    // console.log(q);
    let selObj = { _id: 0 };
    keebus.getRecordsMap(
      q.tb,
      { idDevice: q.idDevice },
      selObj,
      0,
      -1,
      function (rq, rs) {
        // console.log(rs);
        res.status(200).send(rs[0]);
      },
    );
  } else {
    res.status(200).send([]);
  }
});

// https://keebus.pro/getrecords/?collection=units&query={company:001,enabled:true}

app.route(['/getrecords', '/getrecordsMap']).post(function (req, res, next) {
  const q = req.body;
  const line = (q.query.line || '').toUpperCase();
  if (q.query.line && unitsLines[line]) q.query.unit = unitsLines[line].unit;
  if (q.collection !== undefined) {
    console.log(chalk.blue.cyan('Call to POST /getrecordsMap'));
    // console.log('q -------- ',q);
    keebus.getRecordsMap(
      q.collection,
      q.query,
      q.projection,
      parseInt(q.limit) || 0,
      q.sort || { _id: -1 },
      function (error, rs) {
        console.log('getrecordsMap len -------- ', rs.length);
        if (error) {
          console.error('Error fetching records:', error);
          return res.status(500).send({ error: 'Internal Server Error' });
        }
        res.status(200).send(rs);
      },
    );
  } else {
    res.status(200).send([]);
  }
});

// https://keebus.pro/getsingle/?c=alerts&q={idDevice:110010003,key:IL0}
app.route('/getsingle').all(function (req, res, next) {
  if (req.method.toUpperCase() != 'POST' && req.method.toUpperCase() != 'GET')
    res.status(200).send({ 403: 'forbidden' });
  let q = req.query; //for get
  if (req.body.c !== undefined) q = req.body;
  console.log('res >', tools.strToMongoOBJ(q.q));
  if (q.c !== undefined) {
    console.log(chalk.blue.cyan('Call to POST /getrecords'));
    keebus.getRecordsMap(
      q.c,
      q.q,
      q.p || {},
      1,
      q.sort || { _id: -1 },
      function (rq, rs) {
        //keebus.getRecordsMap(q.c, tools.strToMongoOBJ(q.q), tools.strToMongoOBJ(q.p) || {}, 1, q.sort || {_id:-1},function(rq, rs) {
        //  console.log('rs',rs);
        res.status(200).send(rs[0]);
      },
    );
  } else {
    res.status(200).send([]);
  }
});

// http://api.keebus.co/read/?unit=110100001&param=CN2
// https://api.keebus.co/read/?unit=110010003

// https://keebus.co/api/read/?unit=110010003

app.post('/poolSAP', function (req, res) {
  const q = req.body;
  // q.data.status = q.newstatus;
  if (poolSAP[q.unit] === undefined)
    poolSAP[q.unit] = { unit: q.unit, order: q.data }; // order is one object and unit is key pair apart
  const collection = 'orders_' + q.unit.substring(2, 5);

  if (q.data != 0) {
    try {
      // keebus.getRecordsMap(collection,{'unit': q.unit, 'ref': poolSAP[q.unit].order.ref,'idTime': {$gte: poolSAP[q.unit].order.idTime }},{},8,1, (rq,rs)=> {
      keebus.updateRecords(
        collection,
        {
          unit: q.unit,
          ref: poolSAP[q.unit].order.ref,
          idTime: { $gt: poolSAP[q.unit].order.idTime },
        },
        { status: q.newstatus },
        (rs) => {
          res.status(200).send(rs);
        },
      );
    } catch (error) {
      res.status(200).send(error);
    }
  } else {
    delete poolSAP[q.unit];
    res.status(200).send({ poolSAP });
  }
});

function appendJsonLine(file, payload) {
  fs.appendFile(file, JSON.stringify(payload) + '\n', (err) => {
    if (err) console.log(err);
  });
}

function logSapCreateTicketAttempt(event) {
  appendJsonLine('sap_create_ticket_attempts.log', {
    timestamp: new Date().toISOString(),
    type: 'sap_create_ticket_attempt',
    ...event,
  });
}

async function createIncid(
  data,
  timeout = 30000,
  retries = 3,
  requestMeta = {},
) {
  for (let i = 0; i <= retries; i++) {
    const attempt = i + 1;
    const startedAt = Date.now();
    try {
      if (i > 0) console.log(`::: createIncid retry ${i}/${retries}`);
      else console.log('::: createIncid', data);

      const traceHeaders = {};
      if (requestMeta.requestId) {
        traceHeaders['X-Keebus-Request-Id'] = requestMeta.requestId;
      }
      if (requestMeta.idempotencyKey) {
        traceHeaders['Idempotency-Key'] = requestMeta.idempotencyKey;
      }
      if (requestMeta.stopKey) {
        traceHeaders['X-Keebus-Stop-Key'] = requestMeta.stopKey;
      }

      const rs = await axios({
        url: CHVHOST + '/crea_ticket?sap-client=100',
        method: 'post',
        data: { werks: 1000, ...data },
        headers: {
          'Content-Type': 'application/json',
          Authorization: CHVAUTH,
          ...traceHeaders,
        },
        timeout,
      });

      logSapCreateTicketAttempt({
        requestId: requestMeta.requestId || null,
        idempotencyKey: requestMeta.idempotencyKey || null,
        stopKey: requestMeta.stopKey || null,
        endpoint: '/crea_ticket?sap-client=100',
        attempt,
        maxAttempts: retries + 1,
        line: data.arbpl || null,
        tmstart: data.tmstart || null,
        tmend: data.tmend || null,
        timeoutMs: timeout,
        durationMs: Date.now() - startedAt,
        status: 'success',
        sapOk: rs.data && rs.data.ok ? rs.data.ok : null,
        httpStatus: rs.status || null,
        errorCode: null,
      });

      return rs.data;
    } catch (err) {
      const isTimeout = err.code === 'ECONNABORTED';
      // Retry on timeout or network errors (no response)
      const shouldRetry = isTimeout || !err.response;
      const durationMs = Date.now() - startedAt;

      if (!shouldRetry || i === retries) {
        const failureCode = err && err.code ? err.code : true;
        const failureStatus = isTimeout ? 'unknown' : 'failed';
        if (isTimeout) {
          console.error('ECONNABORTED - Final Attempt');
        } else {
          console.error('error code:::::::::::', err.code);
          console.error('error :::::::::::', err);
        }

        logSapCreateTicketAttempt({
          requestId: requestMeta.requestId || null,
          idempotencyKey: requestMeta.idempotencyKey || null,
          stopKey: requestMeta.stopKey || null,
          endpoint: '/crea_ticket?sap-client=100',
          attempt,
          maxAttempts: retries + 1,
          line: data.arbpl || null,
          tmstart: data.tmstart || null,
          tmend: data.tmend || null,
          timeoutMs: timeout,
          durationMs,
          status: failureStatus,
          sapOk: null,
          httpStatus:
            err.response && err.response.status ? err.response.status : null,
          errorCode: failureCode,
        });

        fs.appendFile(
          'errors.txt',
          'UTC ' +
            tools.timeConverter(new Date()) +
            ' - ::: SAP ERROR createIncid -> ' +
            JSON.stringify({ requestMeta, error: err }) +
            '\n',
          (writeErr) => {
            if (writeErr) console.log(writeErr);
          },
        );
        return {
          error: failureCode,
          sapStatus: failureStatus,
          requestId: requestMeta.requestId,
          idempotencyKey: requestMeta.idempotencyKey,
          stopKey: requestMeta.stopKey,
        };
      }

      console.error(`Attempt ${i + 1} failed: ${err.message || err.code}`);

      logSapCreateTicketAttempt({
        requestId: requestMeta.requestId || null,
        idempotencyKey: requestMeta.idempotencyKey || null,
        stopKey: requestMeta.stopKey || null,
        endpoint: '/crea_ticket?sap-client=100',
        attempt,
        maxAttempts: retries + 1,
        line: data.arbpl || null,
        tmstart: data.tmstart || null,
        tmend: data.tmend || null,
        timeoutMs: timeout,
        durationMs,
        status: 'retrying',
        sapOk: null,
        httpStatus:
          err.response && err.response.status ? err.response.status : null,
        errorCode: err && err.code ? err.code : true,
      });

      // Wait before retrying (exponential backoff: 1s, 2s, 4s...)
      const delay = Math.pow(2, i) * 1000;
      console.log(`Waiting ${delay}ms before retry...`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

function insertStopSapRecord(record) {
  return new Promise((resolve) => {
    try {
      if (!db) return resolve({ ok: false, error: 'DB_NOT_CONNECTED' });
      db.collection('linestops_010').insertOne(record, (err, rs) => {
        if (err) {
          console.log('insertStopSapRecord failed: ', err);
          return resolve({ ok: false, error: err.message || err });
        }
        console.log(
          chalk.yellow(`${rs.insertedId} INSERTED in MAIN: linestops_010`),
        );
        resolve({ ok: true, insertedId: rs.insertedId });
      });
    } catch (e) {
      console.log('insertStopSapRecord failed: ', e);
      resolve({ ok: false, error: e.message || e });
    }
  });
}

function updateStopSapStatus(select, set) {
  return new Promise((resolve) => {
    try {
      if (!db) return resolve({ ok: false, error: 'DB_NOT_CONNECTED' });
      db.collection('linestops_010').updateOne(
        select,
        { $set: set },
        (err, rs) => {
          if (err) {
            console.log('updateStopSapStatus failed: ', err);
            fs.appendFile(
              'errors.txt',
              'UTC ' +
                tools.timeConverter(new Date()) +
                ' - ::: SAP ERROR local status update failed -> ' +
                JSON.stringify({
                  select,
                  set,
                  error: err.message || err,
                }) +
                '\n',
              (writeErr) => {
                if (writeErr) console.log(writeErr);
              },
            );
            return resolve({ ok: false, error: err.message || err });
          }
          console.log('linestops_010 SAP status update:', rs.result || rs);
          resolve({ ok: true, result: rs.result || rs });
        },
      );
    } catch (e) {
      console.log('updateStopSapStatus failed: ', e);
      resolve({ ok: false, error: e.message || e });
    }
  });
}

function safeHeaderValue(value) {
  return String(value)
    .replace(/[^a-zA-Z0-9_.:-]/g, '-')
    .replace(/-+/g, '-');
}

function buildSapTrace(body) {
  const stopKey = safeHeaderValue(
    `keebus-stop-${body.line}-${body.tmstart}-${body.tmend}`,
  );
  return {
    stopKey,
    requestId: stopKey,
    idempotencyKey: stopKey,
  };
}

function isDateWithinRange(date, startDate, endDate) {
  return date.isSameOrAfter(startDate) && date.isSameOrBefore(endDate);
}

function checkIfWithinDSTChangeWindow() {
  const today = moment();
  const dstStart = moment().startOf('year').tz('Europe/Paris').startOf('dst'); // Replace 'YourCity'
  const dstEnd = moment().startOf('year').tz('Europe/Paris').endOf('dst');

  // Check if today is within 3 days of DST start or end
  return (
    isDateWithinRange(today, dstStart.subtract(3, 'days'), dstStart) ||
    isDateWithinRange(today, dstEnd.subtract(3, 'days'), dstEnd)
  );
}

app.get('/get-ip', (req, res) => {
  const ip = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
  res.json({ ip });
});

app.post('/SAP_crea_ticket', async function (req, res) {
  await tools.checkAtomic(checkIfWithinDSTChangeWindow());
  const offset = tools.DST === true ? 7200 : 3600;
  const body = req.body;

  if (body.line && body.motive && body.tmstart && body.tmend) {
    const data = {
      aufnr: body.ref,
      arbpl: body.line,
      grund: body.motive,
      ltxa1: body.comment || '',
      tmstart: body.tmstart + offset,
      tmend: body.tmend + offset,
    };
    const dap = body.stopdata || {};
    const stopSelect = { line: body.line, from: body.tmstart, to: body.tmend };
    const sapTrace = buildSapTrace(body);
    // console.log('stopdata --------------------------  ', dap);

    const rs = await keebus.getRecordsMapProm(
      'linestops_010',
      stopSelect,
      { _id: 0 },
      1,
      { _id: -1 },
    );
    console.log('record existent in collection? ', rs);
    const existingStop = rs && rs.length > 0 ? rs[0] : null;
    if (
      existingStop &&
      existingStop.kisdd &&
      existingStop.pernr &&
      Number(existingStop.posnr) > 0
    ) {
      processIntelligenceRecord('processStopEvent', existingStop);
      return res.status(200).send({
        ok: 'X',
        createdObject: {
          kisdd: existingStop.kisdd,
          pernr: existingStop.pernr,
          posnr: existingStop.posnr,
        },
      });
    }

    const pendingStop = {
      ...dap,
      line: body.line,
      from: body.tmstart,
      to: body.tmend,
      sapStatus: 'pending',
      sapError: null,
      sapRequestId: sapTrace.requestId,
      sapIdempotencyKey: sapTrace.idempotencyKey,
      sapStopKey: sapTrace.stopKey,
      sapRequestedAt: Date.now(),
      sapUpdatedAt: Date.now(),
    };
    if (!existingStop) {
      const pendingWrite = await insertStopSapRecord(pendingStop);
      if (!pendingWrite.ok) {
        fs.appendFile(
          'errors.txt',
          'UTC ' +
            tools.timeConverter(new Date()) +
            ' - ::: SAP ERROR local pending insert failed -> ' +
            JSON.stringify({
              stop: stopSelect,
              sapTrace,
              error: pendingWrite.error,
            }) +
            '\n',
          (err) => {
            if (err) console.log(err);
          },
        );
        return res.status(200).send({
          error: 'LOCAL_STOP_RECORD_FAILED',
        });
      }
      fs.appendFile(
        'logsstops.txt',
        'UTC ' +
          tools.timeConverter(new Date()) +
          ' to MongoDB pending -> ' +
          JSON.stringify(pendingStop ? pendingStop.line : pendingStop) +
          '\n',
        (err) => console.log(err),
      );
    } else {
      await updateStopSapStatus(stopSelect, {
        sapStatus: 'pending',
        sapError: null,
        sapRequestId: sapTrace.requestId,
        sapIdempotencyKey: sapTrace.idempotencyKey,
        sapStopKey: sapTrace.stopKey,
        sapUpdatedAt: Date.now(),
      });
    }

    let incid = await createIncid(data, 30000, 3, sapTrace);
    //  console.log(':::::::::::: SAP_crea_ticket',data)
    //  console.log(':::::::::::: SAP_incid',incid)

    if (incid.ok === 'X') {
      dap.kisdd = incid.createdObject.kisdd;
      dap.pernr = incid.createdObject.pernr;
      dap.posnr = incid.createdObject.posnr;
      await updateStopSapStatus(stopSelect, {
        kisdd: dap.kisdd,
        pernr: dap.pernr,
        posnr: dap.posnr,
        sapStatus: 'created',
        sapError: null,
        sapRequestId: sapTrace.requestId,
        sapIdempotencyKey: sapTrace.idempotencyKey,
        sapStopKey: sapTrace.stopKey,
        sapUpdatedAt: Date.now(),
      });
    } else {
      if (
        incid.errorInfo &&
        incid.errorInfo.description &&
        (incid.errorInfo.description.includes('Formato') ||
          incid.errorInfo.description.includes('Tmstart'))
      ) {
        const incidRepetition = await createIncid(data, 30000, 3, sapTrace);
        if (incidRepetition.ok === 'X') {
          incid = incidRepetition;
          dap.kisdd = incidRepetition.createdObject.kisdd;
          dap.pernr = incidRepetition.createdObject.pernr;
          dap.posnr = incidRepetition.createdObject.posnr;
          await updateStopSapStatus(stopSelect, {
            kisdd: dap.kisdd,
            pernr: dap.pernr,
            posnr: dap.posnr,
            sapStatus: 'created',
            sapError: null,
            sapRequestId: sapTrace.requestId,
            sapIdempotencyKey: sapTrace.idempotencyKey,
            sapStopKey: sapTrace.stopKey,
            sapUpdatedAt: Date.now(),
          });
          fs.appendFile(
            'logsstops_retried.txt',
            'UTC ' +
              tools.timeConverter(new Date()) +
              ' SAP retry created -> ' +
              JSON.stringify({ stop: stopSelect, sapTrace }) +
              '\n',
            (err) => console.log(err),
          );
        } else {
          incid = incidRepetition;
          await updateStopSapStatus(stopSelect, {
            sapStatus: 'failed',
            sapError:
              incidRepetition.error || incidRepetition.errorInfo || true,
            sapRequestId: sapTrace.requestId,
            sapIdempotencyKey: sapTrace.idempotencyKey,
            sapStopKey: sapTrace.stopKey,
            sapUpdatedAt: Date.now(),
          });
        }
      }
    }

    if (incid.ok !== 'X') {
      await updateStopSapStatus(stopSelect, {
        sapStatus: incid.sapStatus || 'failed',
        sapError: incid.error || incid.errorInfo || true,
        sapRequestId: sapTrace.requestId,
        sapIdempotencyKey: sapTrace.idempotencyKey,
        sapStopKey: sapTrace.stopKey,
        sapUpdatedAt: Date.now(),
      });
      fs.appendFile(
        'errors.txt',
        'UTC ' +
          tools.timeConverter(new Date()) +
          ' - ::: SAP ERROR final create_ticket -> ' +
          JSON.stringify({ stop: stopSelect, sapTrace, data, incid }) +
          '\n',
        (err) => {
          if (err) console.log(err);
        },
      );
    }

    const datatolog = {
      ...data,
      offset,
      sapTrace,
    };
    fs.appendFile(
      'logsstops.txt',
      'UTC ' +
        tools.timeConverter(new Date()) +
        ' - SAP FWD -> ' +
        JSON.stringify(datatolog) +
        '\n',
      function (err) {
        console.log(err);
      },
    );
    processIntelligenceRecord('processStopEvent', {
      ...pendingStop,
      ...dap,
      line: body.line,
      from: body.tmstart,
      to: body.tmend,
    });
    res.status(200).send(incid);
  } else {
    fs.appendFile(
      'logsstops.txt',
      'UTC ' +
        tools.timeConverter(new Date()) +
        ' - SAP ERROR -> ' +
        JSON.stringify(body) +
        '\n',
      function (err) {
        console.log(err);
      },
    );
    res.status(200).send([{ error: 'bad parameters' }]);
  }
});

async function validateToken(authHeader) {
  let tokenStatus = {
    valid: false,
    expired: false,
    timeToExpire: null,
  };

  const token = authHeader?.startsWith('Bearer ')
    ? authHeader.split(' ')[1]
    : null;

  if (token) {
    try {
      const decoded = jwt.decode(token);
      if (decoded && decoded.exp) {
        const expirationTime = decoded.exp * 1000;
        const currentTime = Date.now();

        if (expirationTime > currentTime) {
          tokenStatus.valid = true;
          tokenStatus.timeToExpire = Math.floor(
            (expirationTime - currentTime) / 60000,
          );
        } else {
          tokenStatus.expired = true;
          tokenStatus.timeToExpire = 0;
        }
      }
    } catch (err) {
      console.log('Error processing token:', err.message);
    }
  }

  return tokenStatus;
}

// Add new endpoint for token validation
app.get('/valid', async (req, res) => {
  const tokenStatus = await validateToken(req.headers?.authorization);
  res.status(200).send(tokenStatus);
});

// Update existing endpoint to use new function
app.post('/SAP_tipos_inc', async (req, res) => {
  console.log(' SAP_tipos_inc  req.body ::::::::::::::', req.body);
  // console.log(
  //   'Authorization header:',
  //   req.headers?.authorization || 'No authorization header'
  // );

  const tokenStatus = await validateToken(req.headers?.authorization);

  const data = {
    werks: 1000,
    arbpl: req.body?.line || '',
  };

  try {
    const incid = await getIncidList(data);
    console.log(
      'SAP_tipos_inc INCID ::::::::::::::::::::::::::::::::::',
      incid,
    );
    res.status(200).send({
      data: incid,
      tokenStatus,
    });
  } catch (error) {
    console.error('Error getting incident list:', error);
    res.status(200).send({
      data: { error: true },
      tokenStatus,
    });
  }
});

async function getIncidList(data, timeout = 5500) {
  // console.log('getIncidList data',data)
  try {
    const rs = await axios({
      url: CHVHOST + '/tipos_inc?sap-client=100',
      method: 'post',
      data,
      headers: {
        'Content-Type': 'application/json',
        Authorization: CHVAUTH,
      },
      timeout,
    });
    return rs.data;
  } catch (err) {
    if (err.code === 'ECONNABORTED') {
      console.error('Request timed out: getIncidList');
    } else {
      console.error('error ECONNABORTED :::::::::::::::::::::::::::::', err);
    }
    fs.appendFile(
      'errors.txt',
      'UTC ' +
        tools.timeConverter(new Date()) +
        ' - ::: SAP ERROR -> ' +
        JSON.stringify(err) +
        '\n',
      (err) => {
        console.log(err);
      },
    );
    return { error: err.code };
  }
}

const APIfunctions = {
  responder: function (req, res) {
    let q = req.query;
    res.status(200).send(q);
  },
  unitsgrid: async (company, cb) => {
    if (company) {
      const collection = 'kvalues_' + company;
      const rsunits = await keebus.getRecordsMapProm(
        'units',
        { company, enabled: true },
        { _id: 0, firmware: 0, deviceID: 0 },
        128,
        { idDevice: 1 },
      );
      const funcs = [];

      for (let i = 0; i < rsunits.length; i++) {
        funcs.push(async () => {
          // console.log('Units :::::',rsunits[i].idDevice);
          const rs =
            (
              await keebus.getRecordsMapProm(
                collection,
                { idDevice: rsunits[i].idDevice },
                {},
                1,
                -1,
              )
            )[0] || {};

          let lastValues = {};
          if (rs._id) {
            lastValues = { _id: rs._id, idTime: rs.idTime };
            rs.reads.forEach((item) => {
              if (rsunits[i].defkey === item.k)
                lastValues.key = parseFloat(item.v);
              // Extract TC and HM for company 016
              if (company === '016') {
                if (item.k === 'TC') lastValues.TC = parseFloat(item.v);
                if (item.k === 'HM') lastValues.HM = parseFloat(item.v);
              }
              //console.log('==---> ',item.k + ' '+ item.v  );
            });
          } else {
            lastValues = {
              error: 'no records found!',
              action: 'enabled: false',
            };
            // keebus.updateOneRecord('units',{'idDevice':rsunits[i].idDevice},{enabled: false}) // Dangerous!!!!
          }
          rsunits[i].lastValues = lastValues;
          return lastValues;
        });
      }
      async.series(funcs, function (err, results) {
        // console.log('rsunits',rsunits);
        if (results) cb(rsunits);
        else cb([]);
      });
    } else {
      cb([]);
    }
  },
};

//http://localhost:5000/api/unitsgrid?c=001

app.get('/api/unitsgrid', (req, res) => {
  if (req.query.c) {
    APIfunctions.unitsgrid(req.query.c, (rs) => {
      res.status(200).send(rs);
    });
  } else {
    res.status(200).send([]);
  }
});

app.post('/api/unitsgrid', (req, res) => {
  if (req.body.c) {
    APIfunctions.unitsgrid(req.body.c, (rs) => {
      res.status(200).send(rs);
    });
  } else {
    res.status(200).send([]);
  }
});

app.route('/api/test').get(function (req, res) {
  // APIfunctions.responder(req, res);
  APIfunctions.unitsgrid('001', (ret) => {
    // console.log(ret);
    res.status(200).send(ret);
  });
});

class CrytpoMasterClass {
  constructor() {
    this.static =
      'znUJEOyOMH09kNSekRt+ku6DvjrN4+YNO0bJgU+uW27DSBjDxrvDs8AwMPaqyUJrphGRbBhHrR2BRdOKrTh19RBawY51HSDQTllOc/8dJlEeMdCbjVmPQhGW/doG94obs';
  }
  cipher(txt, k) {
    return CryptoJS.AES.encrypt(txt, k).toString();
  }
  decipher(enc, k) {
    try {
      const bytes = CryptoJS.AES.decrypt(enc, k);
      return bytes.toString(CryptoJS.enc.Utf8);
    } catch (error) {
      //console.error('error ::: ', error);
      return false;
    }
  }
  randomString(strLength = 1) {
    let result = [];
    const charSet =
      'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
    for (let i = 0; i < strLength; i++) {
      result.push(charSet.charAt(Math.floor(Math.random() * charSet.length)));
    }
    return result.join('');
  }
  fullCrypt(msg, pw, timed = false) {
    console.log('timed', timed);
    if (!timed) {
      timed = 99;
    } else {
      const d = new Date();
      timed = d.getSeconds();
    }
    console.log('timed', timed);

    const n = parseInt(Math.random() * 2) + 2;
    const extra = this.randomString(11);
    console.log('n :', n);
    let cipherB = msg;
    for (let i = 0; i < n; i++) {
      cipherB = this.cipher(cipherB, this.static + pw + timed + extra);
    }
    //console.log('cipherA 1::::',cipherB + extra)
    let cipherA = this.cipher(cipherB + n + extra, pw + this.static + timed);
    cipherA = cipherA.substring(2, cipherA.length);
    return { encrypted: cipherA, timed: timed === 99 ? false : timed };
  }
  fullDecrypt(enc, pw, timed = false) {
    if (!timed) {
      timed = 99;
    } else {
      const d = new Date();
      timed = d.getSeconds();
    }
    console.log('time', timed);
    const decipherA = this.decipher('U2' + enc, pw + this.static + timed);
    if (decipherA !== false) {
      const extrafull = decipherA.substring(decipherA.length - 12);
      const extra = extrafull.substring(1, 12);
      const mainMsg = decipherA.substring(0, decipherA.length - 12);
      // console.log('extra 2::::',extra)
      let decipherB = mainMsg;
      for (let i = 0; i < extrafull.substring(0, 1); i++) {
        decipherB = this.decipher(decipherB, this.static + pw + timed + extra);
      }
      return { decrypted: decipherB, timed: timed === 99 ? false : timed };
    } else {
      return { timed };
    }
  }
}

const CrytpoMaster = new CrytpoMasterClass();

function isWwhiteIP(req) {
  const ip = (
    req.headers['x-forwarded-for'] ||
    req.socket.remoteAddress ||
    ''
  ).split(':ffff:')[1];
  console.log('ip :::', ip);
  return whiteIPs.includes(ip);
}

app.post('/api/crypter', (req, res) => {
  if (isWwhiteIP(req)) {
    const { encrypted, decrypted, pwd, timed } = req.body;
    console.log('decrypter body', req.body);
    let response = {};
    if (encrypted) {
      response = CrytpoMaster.fullDecrypt(encrypted, pwd, timed);
    } else {
      response = CrytpoMaster.fullCrypt(decrypted, pwd, timed) || false;
    }
    console.log('response', response);
    res.status(200).send(response);
  } else {
    res.status(200).send(null);
  }
});

// bot.onText(/pred (.+)/, async(msg, match) => {
//   const chatId = msg.chat.id;
//   const word = match[1];
//   console.log('match',match)
//   console.log('-----',msg.message_id);
//   const query = {};
//   const obj = await keebus.getRecordsMapProm('cryptopred',query,{},1,-1);
//   bot.sendMessage(chatId, word.toUpperCase() + ': $' + obj[0][word.toUpperCase()][1] + ' ' + obj[0][word.toUpperCase()][2] + '%', { parse_mode: 'HTML', disable_web_page_preview: false });
// })

// cron.schedule('52 6 * * *', () => {
// every day '0 2 * * *'
cron.schedule('0 4 * * 1', () => {
  console.log('Scheduled reboot...');
  process.exit(0);
});

cron.schedule('0 6 * * *', () => {
  tools.checkAtomic(true);
  console.log(chalk.green(':::::::: > Daily check Atomic Time ::: '));
});

// cron.schedule('0 2 * * *', () => { //0 2 * * *
//   deleteTweets();
//   console.log(chalk.red(':::::::: > delete tweets ::: '))
// })

console.log(chalk.green('time ::: ' + tools.timeConverter(Date.now())));

// https://portal.1nce.com/management-api/management-api/oauth/token?client_id=user&client_secret=vinnybanzy&redirect_uri=http://keebus.pro/api/oauth/redirect
// https://github.com/login/oauth/authorize?client_id=myclientid123&redirect_uri=http://localhost:8080/oauth/redirect

// app.route('/api/1nce').post(function(req, res) {
//   const ob = req.body;
//   //console.log(ob);
//   const obj = {id: ob.sim.id, msisdn: ob.sim.msisdn, start_timestamp: ob.start_timestamp, end_timestamp: ob.end_timestamp, cost: ob.cost, volume: ob.volume };
//   keebus.insertRecord('1nceSIMS',obj, (e) => console.log(e.insertedId));
//   res.status(200).send(true)
// })

// app.route('/virus').get((req, res)=> {
//    extra.getVirusCases(data => {
//       //keebus.insertRecordOnBackup('virus',data, (r) => console.log(r))
//       res.status(200).send(data)
//   })
// })

// https://keebus.pro/api/valuesByUnit/?id=110010003&lte=2020-10-10T00:00:00.000Z

app.get('/api/valuesByUnit', async (req, res) => {
  const q = req.query;
  let sort = -1;

  if (req.headers.authorization !== API_AUTH) {
    res.status(200).send({ error: 'missing headers' });
    return;
  }
  try {
    if (q.id) {
      const unit = await keebus.getRecordsMapProm(
        'units',
        { idDevice: q.id },
        {},
        1,
        1,
      );
      if (unit[0].idDevice) {
        q.company = q.id.substring(2, 5);
        const reads = q.param
          ? {
              idTime: 1,
              reads: { $elemMatch: { k: q.param.toUpperCase() } },
              _id: 0,
            }
          : { idTime: 1, reads: 1, _id: 0 };
        let query = { idDevice: q.id };
        if (q.gte) {
          if (isNaN(q.gte)) q.gte = tools.objectIdFromDate(q.gte);
          else q.gte = tools.objectIdFromEpoch(q.gte);
          query._id = { $gte: ObjectId(q.gte) };
          sort = 1;
        }
        if (q.lte) {
          if (isNaN(q.lte)) q.lte = tools.objectIdFromDate(q.lte);
          else q.lte = tools.objectIdFromEpoch(q.lte);
          query._id = { $lte: ObjectId(q.lte) };
        }
        console.log('query', query);
        // console.log(chalk.blue.cyan('Call to GET api'));

        const dbqr = await keebus.getRecordsMapProm(
          'kvalues_' + q.company,
          query,
          reads,
          parseInt(q.limit) || 1,
          sort,
        );
        const arr = dbqr[0].reads.map((a) => {
          const item = {};
          item[a.k] = a.v;
          return item;
        });
        arr.push({
          epcTime: parseInt(new Date(dbqr[0].idTime).getTime() / 1000),
        });
        arr.push({ time: dbqr[0].idTime });

        res.status(200).send(arr);
      } else {
        res.status(200).send({ error: 'unit unknown' });
      }
    } else {
      res.status(200).send({ error: 'id required' });
    }
  } catch (e) {
    res.status(200).send({ error: 'general' });
  }
});

// Rate limiter for /api/current endpoint
const limiterApiCurrent = new RateLimiterRedis({
  redis: clientRed,
  keyPrefix: 'api_current_fail',
  points: 5, // 5 failed attempts
  duration: 60 * 60, // 1 hour window
  blockDuration: 60 * 60 * 24, // Block for 24 hours
});

app.get('/api/current', async (req, res) => {
  const q = req.query;
  const clientKey =
    req.headers['x-real-ip'] || req.connection.remoteAddress || 'unknown';

  // Check if client is blocked
  try {
    const rlRes = await limiterApiCurrent.get(clientKey);
    if (rlRes !== null && rlRes.consumedPoints >= 5) {
      const retrySecs = Math.round(rlRes.msBeforeNext / 1000) || 1;
      res.set('Retry-After', String(retrySecs));
      res.status(429).send({
        error: 'too many failed requests',
        retryAfter: retrySecs,
        message:
          'Endpoint blocked due to excessive failed authentication attempts',
      });
      return;
    }
  } catch (err) {
    // Rate limiter error, continue
    console.log('Rate limiter error:', err);
  }

  if (req.headers.authorization !== API_AUTH_KEY) {
    // Consume point for failed authentication
    try {
      await limiterApiCurrent.consume(clientKey);
    } catch (rlRejected) {
      if (rlRejected instanceof Error) {
        console.log('Rate limiter consume error:', rlRejected);
      } else {
        // Blocked due to too many attempts
        const retrySecs = Math.round(rlRejected.msBeforeNext / 1000) || 1;
        res.set('Retry-After', String(retrySecs));
        res.status(429).send({
          error: 'too many failed requests',
          retryAfter: retrySecs,
          message:
            'Endpoint blocked for 24 hours due to excessive failed authentication attempts',
        });
        return;
      }
    }
    res.status(200).send({ error: 'missing headers' });
    return;
  }

  try {
    if (q.c) {
      const company = q.c;
      const collection = 'kvalues_' + company;

      // Get all enabled units for this company
      const units = await keebus.getRecordsMapProm(
        'units',
        { company, enabled: true },
        { _id: 0, idDevice: 1, idUnit: 1, defkey: 1 },
        128,
        { idDevice: 1 },
      );

      if (units.length === 0) {
        res.status(200).send({ error: 'no units found for company' });
        return;
      }

      // Get current values for all units
      const results = [];

      for (const unit of units) {
        try {
          const values = await keebus.getRecordsMapProm(
            collection,
            { idDevice: unit.idDevice },
            { idTime: 1, reads: 1, _id: 1 },
            1,
            -1,
          );

          if (values.length > 0 && values[0].reads) {
            const currentValue = {
              idDevice: unit.idDevice,
              idUnit: unit.idUnit,
              time: values[0].idTime,
              epcTime: parseInt(new Date(values[0].idTime).getTime() / 1000),
              values: {},
            };

            // Map reads array to key-value pairs
            values[0].reads.forEach((item) => {
              // Format numeric values to one decimal place
              const numValue = parseFloat(item.v);
              if (!isNaN(numValue)) {
                currentValue.values[item.k] = Math.round(numValue * 10) / 10;
              } else {
                currentValue.values[item.k] = item.v;
              }
            });

            results.push(currentValue);
          }
        } catch (e) {
          // Skip units with errors
          console.log(`Error fetching values for ${unit.idDevice}:`, e.message);
        }
      }

      // Success - reset the rate limiter for this client
      try {
        await limiterApiCurrent.delete(clientKey);
      } catch (err) {
        console.log('Rate limiter delete error:', err);
      }

      res.status(200).send(results);
    } else {
      res.status(200).send({ error: 'company code (c) required' });
    }
  } catch (e) {
    console.log('Error in /api/current:', e);
    res.status(200).send({ error: 'general error', message: e.message });
  }
});

// Admin endpoint to reset rate limiter
app.post('/admin/reset-rate-limit', async (req, res) => {
  const { ip, endpoint, resetAll } = req.body;

  // Check both API_AUTH and API_AUTH_KEY for admin access
  if (
    req.headers.authorization !== API_AUTH &&
    req.headers.authorization !== API_AUTH_KEY
  ) {
    res.status(401).send({ error: 'unauthorized' });
    return;
  }

  try {
    // Reset all api_current rate limiters
    if (resetAll === true || endpoint === 'all_api_current') {
      const pattern = 'api_current_fail:*';
      const keys = await new Promise((resolve, reject) => {
        clientRed.keys(pattern, (err, keys) => {
          if (err) reject(err);
          else resolve(keys || []);
        });
      });

      let deletedCount = 0;
      if (keys.length > 0) {
        // Delete keys in batches to avoid issues with too many arguments
        for (let i = 0; i < keys.length; i += 100) {
          const batch = keys.slice(i, i + 100);
          const count = await new Promise((resolve, reject) => {
            clientRed.del(...batch, (err, count) => {
              if (err) reject(err);
              else resolve(count);
            });
          });
          deletedCount += count;
        }
      }

      res.status(200).send({
        success: true,
        message: `Reset all api_current rate limiters`,
        deletedKeys: deletedCount,
        endpoint: 'api_current',
      });
      return;
    }

    if (!ip) {
      res.status(400).send({
        error: 'ip parameter required (or use resetAll: true)',
        note: 'To reset all, send: { "resetAll": true } or { "endpoint": "all_api_current" }',
      });
      return;
    }

    // Reset specific IP - try both methods
    const redisKey = `api_current_fail:${ip}`;

    // Method 1: Use limiter delete
    try {
      await limiterApiCurrent.delete(ip);
    } catch (e) {
      console.log(
        'Limiter delete failed, trying direct Redis delete:',
        e.message,
      );
    }

    // Method 2: Direct Redis deletion (more reliable)
    const deleted = await new Promise((resolve, reject) => {
      clientRed.del(redisKey, (err, count) => {
        if (err) reject(err);
        else resolve(count);
      });
    });

    res.status(200).send({
      success: true,
      message: `Rate limit reset for IP: ${ip}`,
      endpoint: 'api_current',
      redisKey: redisKey,
      deleted: deleted,
    });
  } catch (err) {
    console.log('Error resetting rate limit:', err);
    res.status(500).send({ error: 'failed to reset', message: err.message });
  }
});

// Admin endpoint to list blocked IPs
app.get('/admin/list-blocked', async (req, res) => {
  // Check both API_AUTH and API_AUTH_KEY for admin access
  if (
    req.headers.authorization !== API_AUTH &&
    req.headers.authorization !== API_AUTH_KEY
  ) {
    res.status(401).send({ error: 'unauthorized' });
    return;
  }

  try {
    const pattern = 'api_current_fail:*';
    const keys = await new Promise((resolve, reject) => {
      clientRed.keys(pattern, (err, keys) => {
        if (err) reject(err);
        else resolve(keys || []);
      });
    });

    const blockedIPs = [];
    for (const key of keys) {
      try {
        const data = await limiterApiCurrent.get(
          key.replace('api_current_fail:', ''),
        );
        if (data && data.consumedPoints >= 5) {
          blockedIPs.push({
            ip: key.replace('api_current_fail:', ''),
            key: key,
            consumedPoints: data.consumedPoints,
            msBeforeNext: data.msBeforeNext,
            blockedUntil: new Date(
              Date.now() + data.msBeforeNext,
            ).toISOString(),
          });
        }
      } catch (e) {
        // Try to get raw Redis data
        const rawData = await getAsync(key);
        blockedIPs.push({
          ip: key.replace('api_current_fail:', ''),
          key: key,
          rawData: rawData,
        });
      }
    }

    res.status(200).send({
      success: true,
      totalKeys: keys.length,
      blockedIPs: blockedIPs,
    });
  } catch (err) {
    console.log('Error listing blocked IPs:', err);
    res.status(500).send({ error: 'failed to list', message: err.message });
  }
});

// Admin endpoint to reset all Redis rate limiters
app.post('/admin/reset-redis', async (req, res) => {
  const { action, pattern } = req.body;

  // Check both API_AUTH and API_AUTH_KEY for admin access
  if (
    req.headers.authorization !== API_AUTH &&
    req.headers.authorization !== API_AUTH_KEY
  ) {
    res.status(401).send({ error: 'unauthorized' });
    return;
  }

  try {
    if (action === 'flush_all') {
      // DANGEROUS: Flush all Redis data
      await new Promise((resolve, reject) => {
        clientRed.flushall((err, reply) => {
          if (err) reject(err);
          else resolve(reply);
        });
      });
      res.status(200).send({
        success: true,
        message: 'All Redis data flushed',
        warning: 'This action deleted ALL data in Redis',
      });
    } else if (action === 'flush_db') {
      // Flush current database only
      await new Promise((resolve, reject) => {
        clientRed.flushdb((err, reply) => {
          if (err) reject(err);
          else resolve(reply);
        });
      });
      res.status(200).send({
        success: true,
        message: 'Current Redis database flushed',
        warning: 'This action deleted all data in current database',
      });
    } else if (action === 'reset_rate_limiters') {
      // Reset all rate limiter keys
      const patterns = [
        'api_current_fail:*',
        'login_fail_consecutive_username:*',
      ];
      let deletedCount = 0;
      const allKeys = [];

      for (const pat of patterns) {
        const keys = await new Promise((resolve, reject) => {
          clientRed.keys(pat, (err, keys) => {
            if (err) reject(err);
            else resolve(keys || []);
          });
        });
        allKeys.push(...keys);
      }

      // Delete keys in batches to avoid argument limit issues
      if (allKeys.length > 0) {
        for (let i = 0; i < allKeys.length; i += 100) {
          const batch = allKeys.slice(i, i + 100);
          const count = await new Promise((resolve, reject) => {
            if (batch.length === 1) {
              clientRed.del(batch[0], (err, count) => {
                if (err) reject(err);
                else resolve(count);
              });
            } else {
              clientRed.del(...batch, (err, count) => {
                if (err) reject(err);
                else resolve(count);
              });
            }
          });
          deletedCount += count;
        }
      }

      res.status(200).send({
        success: true,
        message: `Reset all rate limiters`,
        deletedKeys: deletedCount,
        totalKeysFound: allKeys.length,
      });
    } else if (action === 'reset_pattern' && pattern) {
      // Reset keys matching a specific pattern
      const keys = await new Promise((resolve, reject) => {
        clientRed.keys(pattern, (err, keys) => {
          if (err) reject(err);
          else resolve(keys || []);
        });
      });

      if (keys.length > 0) {
        const deletedCount = await new Promise((resolve, reject) => {
          clientRed.del(...keys, (err, count) => {
            if (err) reject(err);
            else resolve(count);
          });
        });

        res.status(200).send({
          success: true,
          message: `Reset keys matching pattern: ${pattern}`,
          deletedKeys: deletedCount,
        });
      } else {
        res.status(200).send({
          success: true,
          message: `No keys found matching pattern: ${pattern}`,
          deletedKeys: 0,
        });
      }
    } else {
      res.status(400).send({
        error: 'invalid action',
        validActions: [
          'reset_rate_limiters',
          'flush_db',
          'flush_all',
          'reset_pattern',
        ],
        note: 'reset_pattern requires pattern parameter',
      });
    }
  } catch (err) {
    console.log('Error resetting Redis:', err);
    res.status(500).send({ error: 'failed to reset', message: err.message });
  }
});

app.post('/api/postertest', async (req, res) => {
  // console.log('req.headers', req.headers);
  if (req.headers.auth !== 'gps2001') {
    res.status(200).send({ error: 'missing headers' });
    return;
  }
  // console.log('req.body', req.body);
  res.status(200).send(req.body);
});

app.post('/api/testboolean', async (req, res) => {
  if (req.headers.auth !== 'testing2001') {
    res.status(200).send({ error: 'missing headers' });
    return;
  }
  console.log('req.body', req.body);
  res.status(200).send(true);
});

app.get('/api/staticm', async (req, res) => {
  if (req.headers.auth !== 'testing2001') {
    res.status(200).send({ error: 'missing headers' });
    return;
  }

  const obj = {
    382938: {
      a: 1000,
      b: 2000,
      c: 3000,
    },
    209938: {
      a: 4000,
      b: 5000,
      c: 6000,
    },
    999338: {
      a: 7000,
      b: 8000,
      c: 9000,
    },
  };

  res.status(200).send(obj);
});

app.get('/api/static', async (req, res) => {
  if (req.headers.auth !== 'testing2001') {
    res.status(200).send({ error: 'missing headers' });
    return;
  }
  const obj = { A: 1.5, V: 230, W: 3300, Pct: 24 };
  const randomAdjust = (value) => {
    const maxAdjust = value * 0.1;
    const adjustment = Math.random() * (maxAdjust * 2) - maxAdjust;
    return Number((value + adjustment).toFixed(2));
  };

  for (const key in obj) {
    if (obj.hasOwnProperty(key) && typeof obj[key] === 'number') {
      if (key !== 'Pct') {
        obj[key] = randomAdjust(obj[key]);
      } else {
        obj[key] = (Math.random() * 100).toFixed(1);
        obj[key] += '%';
      }
    }
  }
  res.status(200).send(obj);
});

// http://localhost:5000/api/countersByOrder/?ref=000012014350&param=CN1&debug
// https://keebus.pro/api/countersByOrder/?ref=000012014415&param=CN1
// http://localhost:5000/api/countersByOrder/?ref=000012014415&param=CN1

// new
// https://keebus.pro/api/countersByOrder?ref=000012220121

app.get('/api/countersByOrder', async (req, res) => {
  tools.checkAtomic();

  if (req.headers.authorization !== API_AUTH) {
    res.status(200).send({ error: 'missing headers' });
    return;
  }

  const q = req.query;
  // q.param = q.param || 'CN1';

  // console.log('q',q);

  const projection = {
    field: 0,
    company: 0,
    idproduct: 0,
    TP1: 0,
    TP2: 0,
    TP3: 0,
  };
  const orderStart = await keebus.getRecordsMapProm(
    'orders_010',
    { ref: q.ref },
    projection,
    1,
    1,
  );
  const order_Last = await keebus.getRecordsMapProm(
    'orders_010',
    { ref: q.ref },
    projection,
    1,
    -1,
  );

  const offset = tools.DST ? 7200000 : 3600000;

  if (orderStart[0] !== undefined) {
    //console.log('order_Last',order_Last[0]);

    q.unit = orderStart[0].unit;
    q.gte = tools.getUnixTimeObjectId(orderStart[0]._id);
    q.lte = tools.getUnixTimeObjectId(order_Last[0]._id);

    const part = {};
    const collection = `kvalues_${orderStart[0].unit.substring(2, 5)}`;
    const query = { idDevice: orderStart[0].unit };

    part.line = orderStart[0].line;
    part.status = order_Last[0].status;

    if (q.debug !== undefined) {
      part.unit = q.unit;
      part.ref = q.ref;
      part.alias = orderStart[0].aliasref;
      part.SAPtime_StartUTC = orderStart[0].idTime;
      part.SAPtime_EndedUTC = order_Last[0].idTime;
      part.SAPstart_id = orderStart[0]._id;
      part.stObject = tools.timeConverter(
        1000 * tools.getUnixTimeObjectId(orderStart[0]._id),
      );
      part.dtnow = tools.timeConverter(Date.now());
      part.SAPended_id = order_Last[0]._id;
      part.DST = tools.DST === 'true';
    }

    query._id = { $gte: ObjectId(tools.objectIdFromEpoch(q.gte)) };
    const counterStart = (
      await keebus.getRecordsMapProm(collection, query, {}, 1, 1)
    )[0];

    query._id = { $lte: ObjectId(tools.objectIdFromEpoch(q.lte)) };
    const counterEnd = (
      await keebus.getRecordsMapProm(collection, query, {}, 1, -1)
    )[0];

    // part.increm_CN1= part.CN1_ended - part.CN1_start || 0;
    // part.increm_CN2= part.CN2_ended - part.CN2_start || 0;

    // part.increm_CN= (part.CN_ended - part.CN_start) || 0;
    part.RCN = order_Last[0].RCN;
    part.num_items = orderStart[0].num_items;
    part.items_box = orderStart[0].items_box;

    if (q.debug !== undefined) {
      part.SAPtime_Start = tools.timeConverter(1000 * q.gte + offset);
      part.start_idTime =
        counterStart && counterStart.idTime
          ? tools.timeConverter(Date.parse(counterStart.idTime) + offset)
          : tools.timeConverter(offset);
      part.ended_idTime =
        counterEnd && counterEnd.idTime
          ? tools.timeConverter(Date.parse(counterEnd.idTime) + offset)
          : tools.timeConverter(offset);

      part.start_idTimeUTC = counterStart.idTime;
      part.ended_idTimeUTC = counterEnd.idTime;
      part.start_id = counterStart._id;
      part.ended_id = counterEnd._id;
      // part.start_num = (counterStart.reads.filter(read => read.k === q.param))[0].v;
      // part.ended_num = (counterEnd.reads.filter(read => read.k === q.param))[0].v;
    }

    res.status(200).send(part);
  } else {
    res
      .status(200)
      .send({ error: `the ref ${q.ref} doesn't exist in the database!` });
  }
});

// https://keebus.pro/api/read/?unit=110010003
app.route('/api/_read').all(function (req, res, next) {
  if (req.method.toUpperCase() !== 'POST' && req.method.toUpperCase() !== 'GET')
    res.status(200).send({ 403: 'forbidden' });
  const q = req.body.unit !== undefined ? req.body : req.query;
  //  console.log('body',req.body);
  const limit = parseInt(q.limit) || 1;
  if (q.unit !== undefined) {
    q.company = q.unit.substring(2, 5);
    const collection = 'kvalues_' + q.company;
    const idUnit = q.unit || '110100001';
    const reads =
      q.param === undefined
        ? { idTime: 1, reads: 1, _id: 0 }
        : {
            idTime: 1,
            reads: { $elemMatch: { k: q.param.toUpperCase() } },
            _id: 0,
          };
    const query =
      q.a !== undefined && q.b !== undefined
        ? {
            idDevice: idUnit,
            _id: { $lte: ObjectId(q.a), $gte: ObjectId(q.b) },
          }
        : { idDevice: idUnit };
    console.log(chalk.blue.cyan('Call to GET api')); //'reads':{$elemMatch: {'k': q.param}}
    keebus.getRecords(collection, query, reads, limit, -1, function (rq, rs) {
      //'reads.v':1
      //    console.log('rs',rs);
      res.status(200).send(rs);
    });
  } else {
    q.error = true;
    res.status(200).send(q);
  }
});

//https://keebus.pro/api/_read/?line=b42
app.route('/api/read').get(function (req, res) {
  const q = req.query;
  const limit = parseInt(q.limit) || 1;
  const line = (q.line || '').toUpperCase();
  //TODO: add token param
  if (q.line && unitsLines[line]) {
    q.unit = unitsLines[line].unit;
    q.cnt = unitsLines[line].cnt || 'CN1';
  }

  if (q.unit) {
    q.company = q.unit.substring(2, 5);
    const collection = 'kvalues_' + q.company;
    const idUnit = q.unit || '110100001';
    const reads =
      q.param === undefined
        ? { idTime: 1, reads: 1, _id: 0 }
        : {
            idTime: 1,
            reads: { $elemMatch: { k: q.param.toUpperCase() } },
            _id: 0,
          };
    const query =
      q.a !== undefined && q.b !== undefined
        ? {
            idDevice: idUnit,
            _id: { $lte: ObjectId(q.a), $gte: ObjectId(q.b) },
          }
        : { idDevice: idUnit };
    console.log(chalk.blue.cyan('Call to GET api')); //'reads':{$elemMatch: {'k': q.param}}
    keebus.getRecords(collection, query, reads, limit, -1, function (rq, rs) {
      rs[0] = { ...rs[0], act: q.cnt };
      res.status(200).send(rs); //active cnt
    });
  } else {
    q.error = true;
    res.status(200).send(q);
  }
});

// https://keebus.pro/api/readcounters/?unit=110100001&param=CN1&gte=2019-11-01T00:00:00.000Z
app.route('/api/readcounters').all(function (req, res) {
  if (req.method.toUpperCase() !== 'POST' && req.method.toUpperCase() !== 'GET')
    res.status(200).send({ 403: 'forbidden' });
  const q = req.body.unit || req.body.line ? req.body : req.query;

  const line = (q.line || '').toUpperCase();

  if (q.line && unitsLines[line]) q.param = unitsLines[line].cnt || 'CN1';

  q.dataset = q.dataset || false;
  q.param = q.param || 'CN1';
  //console.log('body -->',q);
  keebus.readFromInterval(q, (cb) => {
    const speed = pure.countersToSpeed(cb, q.dataset);
    if (q.dataset == 'object') {
      const obj = [];
      speed.dataset.map((item) =>
        obj.push({ k: parseInt(item[0]), v: item[1] }),
      );
      res.status(200).send(obj);
    } else {
      res.status(200).send(speed);
    }
  });
});

//https://keebus.pro/api/readOrders/?unit=110100001&gte=1585540800
// localhost:5000/api/readOrders/?unit=110100001&limit=64
// http://localhost:5000/api/readOrders/?unit=110100001&ref=000012014245&limit=3
//  http://localhost:5000/api/readOrders/?unit=110100001&ref=latest

// https://keebus.pro/api/readOrders/?unit=110100001&ref=000012014245&limit=64
// https://keebus.pro/api/readOrders/?line=b58&ref=latest

app.route('/api/readOrders').get(async (req, res) => {
  // ref: latest, all, orderRef
  const q = req.body.unit || req.body.line ? req.body : req.query;
  const limit = parseInt(q.limit) || parseInt(process.env.LIMIT_ORDERS) || 512;

  const line = (q.line || '').toUpperCase();

  if (q.line && unitsLines[line]) q.unit = unitsLines[line].unit;

  if (q.unit) {
    q.company = q.unit.substring(2, 5);
    // const collection = (''+q.debug!=='true' ? 'orders_' : '_orders_') + q.company;
    const collection = 'orders_' + q.company;
    const projection = { field: 0, company: 0, TP1: 0, TP2: 0, TP3: 0 };
    console.log(chalk.blue('::: read order API, collection:' + collection));

    const query = { line: q.line };

    if (q.gte && q.gte > 15e8) {
      query._id = { $gte: ObjectId(tools.objectIdFromEpoch(q.gte)) };
      if (q.lte !== undefined && q.lte !== 0 && q.lte > q.gte) {
        query._id = {
          $gte: ObjectId(tools.objectIdFromEpoch(q.gte)),
          $lte: ObjectId(tools.objectIdFromEpoch(q.lte)),
        };
        //ifconsole.log(chalk.blue(query._id));
      }
    }

    if (q.ref && q.ref !== 'all' && q.ref !== 'latest') query.ref = q.ref;
    if (q.ref === 'latest') {
      const latest = await keebus.getRecordsMapProm(
        collection,
        query,
        projection,
        1,
        -1,
      );
      if (latest[0] && latest[0].ref) query.ref = latest[0].ref;
    }
    const rs = await keebus.getRecordsMapProm(
      collection,
      query,
      projection,
      limit,
      -1,
    );

    for (let i = 0; i < rs.length; i++) {
      rs[i].localTime = tools.timeConverter(
        keebus.getUnixTimeObjectId(rs[i]._id) * 1000,
      );
      rs[i].startedAt = tools.timeConverter(rs[i].time_start * 1000);
      rs[i].DST = tools.DST === 'false' ? 0 : 1;
      delete rs[i]._id;
    }
    // mutted
    // console.log(rs)
    res.status(200).send(rs);
  } else {
    res.status(200).send([]);
  }
});

app.route('/api/readOrdersUnit').get(function (req, res) {
  // ref: latest, all, orderRef
  const q = req.body.unit !== undefined ? req.body : req.query;
  const limit = parseInt(q.limit) || 14400; //10 days max for order
  if (q.unit !== undefined) {
    q.company = q.unit.substring(2, 5);
    const collection =
      ('' + q.debug !== 'true' ? 'orders_' : '_orders_') + q.company;
    const projection = { field: 0, company: 0, TP1: 0, TP2: 0, TP3: 0 };
    console.log(chalk.blue('::: read order API, collection:' + collection));

    const query = { unit: q.unit };

    if (q.gte !== undefined && q.gte > 15e8) {
      query._id = { $gte: ObjectId(tools.objectIdFromEpoch(q.gte)) };
      if (q.lte !== undefined && q.lte !== 0 && q.lte > q.gte) {
        query._id = {
          $gte: ObjectId(tools.objectIdFromEpoch(q.gte)),
          $lte: ObjectId(tools.objectIdFromEpoch(q.lte)),
        };
        // console.log(chalk.blue(':::::::', query._id ));
      }
    }

    if (q.ref === 'latest') {
      //latest for that unit
      keebus.getRecordsMap(
        collection,
        { unit: q.unit },
        projection,
        1,
        -1,
        function (rq, rs) {
          query.ref = rs[0].ref;
          keebus.getRecordsMap(
            collection,
            query,
            projection,
            limit,
            -1,
            function (rq, rs) {
              //console.log('rs 2',rs.length);
              //console.log(keebus.getUnixTimeObjectId(rs[0]._id))
              for (let i = 0; i < rs.length; i++) {
                rs[i].localTime = tools.timeConverter(
                  keebus.getUnixTimeObjectId(rs[i]._id) * 1000,
                );
                rs[i].startedAt = tools.timeConverter(rs[i].time_start * 1000);
                delete rs[i]._id;
              }
              res.status(200).send(rs);
            },
          );
        },
      );
    } else {
      if (q.ref !== 'all' && q.ref !== undefined) query.ref = q.ref;
      keebus.getRecordsMap(
        collection,
        query,
        projection,
        limit,
        -1,
        function (rq, rs) {
          //console.log('rs 2',rs);
          for (let i = 0; i < rs.length; i++) {
            rs[i].localTime = tools.timeConverter(
              keebus.getUnixTimeObjectId(rs[i]._id) * 1000,
            );
            rs[i].startedAt = tools.timeConverter(rs[i].time_start * 1000);
            delete rs[i]._id;
          }
          res.status(200).send(rs);
        },
      );
    }
  } else {
    res.status(200).send([]);
  }
});

// https://keebus.pro/api/live/?unit=110010003
app.route('/api/live').all(function (req, res, next) {
  if (req.method.toUpperCase() != 'POST' && req.method.toUpperCase() != 'GET')
    res.status(200).send({ 403: 'forbidden' });
  let q = req.query; //for get
  if (req.body.unit !== undefined) q = req.body;
  //console.log('body',req.body);
  let limit = parseInt(q.limit) || 1;
  if (q.unit !== undefined) {
    q.company = q.unit.substring(2, 5);
    let collection = 'kvalues_' + q.company;
    let idUnit = q.unit || '110100001';
    let reads =
      q.param === undefined
        ? { idTime: 1, reads: 1, _id: 0 }
        : {
            idTime: 1,
            reads: { $elemMatch: { k: q.param.toUpperCase() } },
            _id: 0,
          };
    let query =
      q.a !== undefined && q.b !== undefined
        ? {
            idDevice: idUnit,
            _id: { $lte: ObjectId(q.a), $gte: ObjectId(q.b) },
          }
        : { idDevice: idUnit };
    // console.log(chalk.blue.cyan('Call to GET api')); //'reads':{$elemMatch: {'k': q.param}}
    keebus.getRecordsMap(
      collection,
      query,
      reads,
      limit,
      -1,
      function (rq, rs) {
        //'reads.v':1
        //  console.log('query ----> ',query);
        //   console.log('reads',reads);
        //  console.log('rs',rs);
        res.status(200).send(rs);
      },
    );
  } else {
    q.error = true;
    res.status(200).send(q);
  }
});

// https://github.com/aaronpk/Overland-iOS#api
// https://overland.p3k.app
// https://nominatim.openstreetmap.org/search.php?q=50.077558814108%2C14.4388460922956&polygon_geojson=1&viewbox=
// https://nominatim.openstreetmap.org/reverse?format=json&lat=50.077558814108&lon=14.4388460922956&zoom=18&addressdetails=1
// https://api.opencagedata.com/geocode/v1/json?key=01758e5d7fcd4995a9ab856daf16cc51&q=50.077558814108+14.4388460922956&pretty=1&no_annotations=1
// https://opencagedata.com/api

// app.route('/api/gps').post(function(req, res) {
//     const ob = req.body.locations[0];
//     const obj = {lat: ob.geometry.coordinates[1],lng: ob.geometry.coordinates[0], ...ob.properties };
//     console.log('GPS :::::',obj)
//     keebus.insertRecord('mobilegps',obj, (e) => console.log(e))
//     res.status(200).send({result: 'ok'})
// })

//  http://keebus.co/api/orders/?unit=110100001&time_start=1530121796&ref=282773A
//  http://api.keebus.co/orders/?unit=110100001&time_start=1530121796&ref=282773A
//  http://api.keebus.co/orders/?unit=110100001&time_start=1530312796&ref=282773B
//  https://api.keebus.co/orders/?unit=110100001&time_start=1536681837&ref=282773B

// https://keebus.pro/api/orders POSTMAN
// localhost:5000/api/orders POSTMAN

app.post(['/api/orders', '/api/orders_test'], async (req, res) => {
  const ts = Math.floor(Date.now() / 1000);
  const q = req.body;
  const error = { error: true };
  // console.log('query',q);
  // saving log
  if (orderlog)
    fs.appendFile(
      'logs.txt',
      'UTC ' +
        tools.timeConverter(new Date()) +
        ' - orders -> ' +
        JSON.stringify(q) +
        '\n',
      function (err) {
        if (err) throw fs.appendFile('errors.txt', JSON.stringify(err) + '\n');
      },
    );
  // const time_now = tools.objectIdFromEpoch(ts);

  if (!isNaN(Date.parse(q.time_start)))
    q.time_start = parseInt(Date.parse(q.time_start) / 1000);
  q.time_start = q.time_start - (tools.DST ? 7200 : 3600);
  //console.log(tools.timeConverter(q.time_start * 1000));

  // let time_start = 0
  // const error = {'unit': q.unit, 'time_start': q.time_start, 'error': true};
  // if (q.time_start===undefined || q.time_start.length < 10 || isNaN(q.time_start)) {
  //     time_start = tools.objectIdFromEpoch(ts - 300);
  // }else{
  //     time_start = tools.objectIdFromEpoch(q.time_start);// 5 min at least
  // }

  if (q.unit !== undefined) {
    q.company = q.unit.substring(2, 5);
    const collection = 'kvalues_' + q.company;
    const idUnit = q.unit || '110100001';
    //add to ordersPool
    const newOrder = {
      unit: idUnit,
      time_start: q.time_start || ts,
      ref: q.ref || 0,
    };
    ordersPool = ordersPool.filter((item) => item.unit != idUnit);
    ordersPool.push(newOrder);

    let reads =
      q.param === undefined
        ? { idTime: 1, reads: 1, _id: 0 }
        : {
            idTime: 1,
            reads: { $elemMatch: { k: q.param.toUpperCase() } },
            _id: 0,
          };
    console.log(chalk.blue.cyan('Call to ORDERS API'));
    // keebus.getRecords(collection,{'idDevice': idUnit,'_id': {$gte: ObjectId(time_start)}},reads,1,1,function(rq, rs) {

    // let rs = await keebus.getRecordsMapProm(collection,{'idDevice': idUnit,'_id': {$gte: ObjectId(time_start)}},reads,1,1);
    let rs = await keebus.getRecordsMapProm(
      collection,
      { idDevice: idUnit },
      reads,
      1,
      -1,
    );
    rs = rs[0];

    const wanted = ['CN1', 'CN2', 'CN3', 'KW0'];
    let final = { unit: idUnit };
    final.ref = q.ref || '0';
    if (q.aliasref !== undefined) final.aliasref = q.aliasref;
    let temp = [];
    let main = [];

    if (rs && rs.reads) {
      rs.reads.forEach((item) => {
        if (wanted.indexOf(item.k) !== -1) temp[item.k] = item.v;
      });
      temp.time = Math.floor(new Date(rs.idTime) / 1000);
      //final.tstart = rs.idTime;
      main.push(temp);
      console.log('temp :::::::::::::::::::::', rs);

      temp = [];

      rs.reads.forEach((item) => {
        if (wanted.indexOf(item.k) !== -1) temp[item.k] = item.v;
      });
      main.push(temp);
      temp.time = Math.floor(new Date(rs.idTime) / 1000);
      final.idTime = rs.idTime;

      console.log('main :::::::::::::::::::::', main);

      wanted.forEach((item) => {
        let kitem = item;
        if (item.indexOf('CN') !== -1) {
          kitem = `R${item}`;
          if (main[1][item] !== undefined) final[item] = main[1][item];
          //console.log('final[item]',final[item])
        }
        if (main[1][item] !== undefined)
          final[kitem] = main[1][item] - (main[0][item] || main[1][item]);
        if (item === 'KW0') {
          final['RWH0'] = final[kitem];
          final['WH0'] = main[1][item];
          delete final['KW0'];
        }
      });
      final['TMR'] = main[1]['time'] - (main[0]['time'] || main[1]['time']);
      wanted.forEach((item) => {
        if (item.indexOf('CN') !== -1) {
          let ind = item.substring(2, 3);
          if (final[`RCN${ind}`] !== undefined) {
            final[`EP${ind}`] = 0;
            // final[`EP${ind}`] = Math.round(final[`RCN${ind}`] / final['RWH0'] * 100) / 100;
            final[`TP${ind}`] =
              Math.round(
                ((60 * final[`RCN${ind}`]) / (final['TMR'] || 1)) * 100,
              ) / 100; // per minute
            if (q[`tops_${ind}`] !== undefined)
              final[`DTS${ind}`] = parseFloat(
                (final[`TP${ind}`] / q[`tops_${ind}`]).toFixed(2),
              );
          }
        }
      });

      const valsArr = ['CN1', 'CN2', 'RCN1', 'RCN2', 'RCN3'];

      valsArr.forEach((v) => {
        if (final[v] !== undefined) q[v] = final[v];
      });

      if (q['tops_1'] !== undefined) q['tops_1'] = parseInt(q['tops_1']);
      //if (q['tops_2']!==undefined) q['tops_2'] = parseInt(q['tops_2']);
      //if (q['tops_3']!==undefined) q['tops_3'] = parseInt(q['tops_3']);

      if (final['TP1'] !== undefined) q['TP1'] = parseFloat(final['TP1']);
      if (final['TP2'] !== undefined) q['TP2'] = parseFloat(final['TP2']);
      if (final['TP3'] !== undefined) q['TP3'] = parseFloat(final['TP3']);

      //  https://keebus.pro/api/orders/?unit=110100003&ref=000011809756&field=manufacturing_order&time_start=2018-11-21T12:14:50.000Z&tops_2=40.000&items_box=12&num_items=7500.000&aliasref=ALLIOLI%20MORTERO%20150MLX12UDS%20CHOVI%20ALEMAN
      //  https://keebus.pro/api/orders/?unit=110100002&ref=000011809729&field=manufacturing_order&status=processing&time_start=2018-11-22T23:42:05.000Z&tops_2=16.667&items_box=12&num_items=1920.000&aliasref=KETCHUP 480G SUPERSOL

      // final :::: {
      //   unit: '110100001',
      //   ref: '000012219949',
      //   aliasref: 'ALLIOLI MORTERO 180MLX24UDS CHOVI',
      //   tstart: 2022-08-29T07:18:21.335Z,
      //   idTime: 2022-08-29T07:18:21.335Z,
      //   CN1: 51239139,
      //   RCN1: 0,
      //   CN2: 9547439,
      //   RCN2: 0,
      //   RWH0: 0,
      //   WH0: 8799,
      //   TMR: 0,
      //   EP1: NaN,
      //   TP1: 0,
      //   EP2: NaN,
      //   TP2: 0,
      //   DTS2: 0
      // }

      q['items_box'] = parseInt(q['items_box']);
      q['num_items'] = parseInt(q['num_items']);

      const now = new Date();
      q['idTime'] = now.toISOString();
      q['tmsNow'] = parseInt(Date.now());
      //console.log('to DB :::: ',q)

      //dbbackup.collection('orders_'+q.company).insertOne(q, (err)=>{
      db.collection('orders_' + q.company).insertOne(q, (err) => {
        if (err) console.log('err', err);
        else {
          console.log(
            chalk.yellow('unit ' + idUnit + ': stored with _id: ' + q._id),
          );
          processIntelligenceRecord('processSapOrder', q);
        }
      });
      // console.log('final ::::',final);
      res.status(200).send(final);
      temp = main = final = rs = null;
    } else {
      res.status(200).send({ error: 'unknown unit' });
    }
  } else {
    res.status(200).send(error);
  }
});

app.post(['/api/_ordersLine'], async (req, res) => {
  const q = req.body;
  console.log(chalk.red('Call to :::ORDERSLINE B::: line API'));

  const error = {
    line: q.line || null,
    time_start: q.time_start,
    error: true,
    bad_token: true,
  };
  const resp = req.headers.token === token_chovi ? q : error;

  if (resp.error) {
    console.log(error);
    fs.appendFile('errors.txt', JSON.stringify(error) + '\n', () => {});
  } else {
    resp.token = true;
    console.log(resp);
  }
  res.status(200).send(resp);
});

app.post(['/api/ordersLine'], async (req, res) => {
  const ts = Math.floor(Date.now() / 1000);
  const q = req.body;
  // console.log(chalk.cyan('Call to :::ORDERSLINE A::: line API'));
  const error = { line: q.line || null, time_start: q.time_start, error: true };
  // saving log
  if (orderlog)
    fs.appendFile(
      'logsline.txt',
      'UTC ' +
        tools.timeConverter(new Date()) +
        ' - orders -> ' +
        JSON.stringify(q) +
        '\n',
      function (err) {
        if (err) {
          fs.appendFile('errors.txt', JSON.stringify(err) + '\n', () =>
            console.log('error: ' + JSON.stringify(err)),
          );
        }
      },
    );

  if (!isNaN(Date.parse(q.time_start)))
    q.time_start = parseInt(Date.parse(q.time_start) / 1000);
  q.time_start = q.time_start - (tools.DST ? 7200 : 3600);

  if (q.line && req.headers.token === token_chovi) {
    const wcnt = unitsLines[q.line.toUpperCase()].cnt;
    q.unit = unitsLines[q.line.toUpperCase()].unit;

    q.company = q.unit.substring(2, 5);
    const collection = 'kvalues_' + q.company;

    //add to ordersPool
    const newOrder = {
      unit: q.unit,
      time_start: q.time_start || ts,
      ref: q.ref || 0,
    };
    ordersPool = ordersPool.filter((item) => item.unit != q.unit);
    ordersPool.push(newOrder);

    let reads =
      q.param === undefined
        ? { idTime: 1, reads: 1, _id: 0 }
        : {
            idTime: 1,
            reads: { $elemMatch: { k: q.param.toUpperCase() } },
            _id: 0,
          };
    // keebus.getRecords(collection,{'idDevice': idUnit,'_id': {$gte: ObjectId(time_start)}},reads,1,1,function(rq, rs) {

    // let rs = await keebus.getRecordsMapProm(collection,{'idDevice': idUnit,'_id': {$gte: ObjectId(time_start)}},reads,1,1);
    let rs = await keebus.getRecordsMapProm(
      collection,
      { idDevice: q.unit },
      reads,
      1,
      -1,
    );
    rs = rs[0];

    let rsstart = await keebus.getRecordsMapProm(
      collection,
      { idDevice: q.unit, _id: { $gte: ObjectId(q.time_start) } },
      reads,
      1,
      1,
    );
    rsstart = rsstart[0];

    //  console.log(q.unit + ' start ************************************************************************');
    //  console.log(rsstart);
    //  console.log(q.line + ' start ************************************************************************');
    //  console.log(q.unit + ' end ************************************************************************');
    //  console.log(rs);
    //  console.log(q.line + ' end ************************************************************************');

    const wanted = ['CN1', 'CN2', 'CN3', 'KW0'];

    let reads_end = {};
    (rs && Array.isArray(rs.reads) ? rs.reads : []).forEach((item) => {
      if (wanted.indexOf(item.k) != -1) reads_end[item.k] = item.v;
    });

    let reads_start = {};
    (rsstart && Array.isArray(rsstart.reads) ? rsstart.reads : []).forEach(
      (item) => {
        if (wanted.indexOf(item.k) != -1) reads_start[item.k] = item.v;
      },
    );
    //console.log('reads_start ::::',reads_start);
    //console.log('reads_end ::::',reads_end);

    const response = { line: q.line, unit: q.unit };
    response.ref = q.ref !== undefined ? q.ref : '0';
    response.status = q.status;
    if (q.aliasref !== undefined) response.aliasref = q.aliasref;
    let temp = {};
    let main = [];

    //console.log('post q --------------------------',q);

    if (rs && rs.reads) {
      // console.log('rs :::::::::::::::::::::',rs);
      rs.reads.forEach((item) => {
        if (wanted.indexOf(item.k) !== -1) temp[item.k] = item.v;
      });
      main.push(temp);
      response.tstart = new Date(q.time_start * 1000).toISOString();

      //  q['tops_1'] = q['tops_3'] && parseInt(q['tops_1']);
      q['tops_2'] = q['tops_2'] && parseInt(q['tops_2']);
      // q['tops_3'] = q['tops_3'] && parseInt(q['tops_3']);

      q.items_box = parseInt(q.items_box);
      q.num_items = parseInt(q.num_items);

      const now = new Date();
      q.idTime = response.tmsNow = now.toISOString();
      q.tmsNow = Date.now();

      response.TMR = parseInt((q.tmsNow - q.time_start * 1000) / 1000);
      response.RCN = q.RCN = reads_end[wcnt] - reads_start[wcnt];
      response.TP =
        Math.round((100 * response.RCN) / parseInt(response.TMR / 60)) / 100;

      db.collection('orders_' + q.company).insertOne(q, (err) => {
        if (err) {
          console.log('err', err);
        } else {
          console.log(
            chalk.yellow('::: ' + q.line + ' ' + q.unit + ' ' + q._id),
          );
          processIntelligenceRecord('processSapOrder', q);
        }
      });
      // !err ? console.log(chalk.yellow('line: '+q.line+' unit: '+q.unit+': stored with _id: ' + q._id)) : console.log('err',err);
      //console.log('response ******************',response);
      res.status(200).send(response);
      main = rs = rsstart = null;
    } else {
      error.desc = 'unknown line';
      res.status(200).send(error);
    }
  } else {
    res.status(200).send(error);
  }
});

// http://keebus.co/apigraph?idDevice=110010004&param=AI5&limit=6400&a=5ac3c8740000000000000000&b=5ac25ad40000000000000000
// http://keebus.co/highstock.html

// app.route('/apigraph').all(function(req, res, next) {
//   const method = req.method + '';
//   if (method.toUpperCase()!=='POST' && method.toUpperCase()!=='GET') res.status(200).send({403:'forbidden'});
//   const q = req.body.idDevice!==undefined ? req.body : req.query;

//   if (q.idDevice!==undefined && q.param!==undefined) {
//      console.log(chalk.green('Call to GET /apigraph'));
//      keebus.getRecordbyParam(q, e => res.status(200).send(e))
//   } else {
//     res.status(200).send({avg: 0,dataset: [[now,0],[now+1000,0],[now+2000,0]]})
//   }
// })

app.route('/apigraph').all(function (req, res) {
  const method = req.method + '';
  if (method.toUpperCase() !== 'POST' && method.toUpperCase() !== 'GET')
    res.status(200).send({ 403: 'forbidden' });
  const q =
    req.body.line !== undefined || req.body.idDevice !== undefined
      ? req.body
      : req.query;

  console.log('q:::', q);

  //https://keebus.pro/apigraph?line=B56&b=632151c0&a=6322a340
  if (q.a && q.a.length < 9) q.a = q.a + '0000000000000000';
  if (q.b && q.b.length < 9) q.b = q.b + '0000000000000000';

  const line = (q.line || '').toUpperCase();

  if (q.line && unitsLines[line]) {
    q.idDevice = unitsLines[line].unit;
    q.param = unitsLines[line].cnt || 'CN1';
  }

  if (q.idDevice !== undefined && q.param !== undefined) {
    console.log(chalk.green('Call to GET /apigraph'));
    keebus.getRecordbyParam(q, (e) => {
      if (q.seconds && e.dataset && e.dataset[0]) {
        for (let i = 0; i < e.dataset.length; i++) {
          e.dataset[i][0] = e.dataset[i][0] / 1000;
        }
      }
      if (e && e.dataset) {
        console.log('apigraph length ::', e.dataset.length);
      } else {
        console.log('error apigraph unit ::', q.idDevice);
      }
      return res.status(200).send(e);
    });
  } else {
    res.status(200).send({
      avg: 0,
      dataset: [
        [now, 0],
        [now + 1000, 0],
        [now + 2000, 0],
      ],
    });
  }
});

app.post('/getparamsrecs', function (req, res) {
  const q = req.body;
  if (q.idDevice !== undefined) {
    console.log(chalk.green('Call from POST /getparamsrecs'));
    keebus.getRecordsParams(q, (e) => res.status(200).send(e));
  } else {
    res.status(200).send({
      dataset: [
        [now, 0],
        [now + 1000, 0],
        [now + 2000, 0],
      ],
    });
  }
});

app.route('/getMultiSingleRecords').post(function (req, res, next) {
  const q = req.body;
  if (q.idDevice !== undefined) {
    console.log(chalk.blue.red('Call to /getMultiSingleRecords'));
    keebus.getMultiSingleRecords(q, (e) => res.status(200).send(e));
  } else {
    res.status(200).send(false);
  }
});

app.route('/duplicateDoc').post((req, res) => {
  if (req.body) {
    keebus.duplicateDoc(req.body.collection, req.body.id, (inserted) => {
      res.status(200).send(inserted);
    });
  } else {
    res.status(200).send(false);
  }
});

app.route('/distincts').post(async (req, res) => {
  if (req.body) {
    res
      .status(200)
      .send(await keebus.distincts(req.body.collection, req.body.field));
  } else {
    res.status(200).send(false);
  }
});

app.route('/summary').post(function (req, res, next) {
  //   let q = req.query;
  let q = req.body;
  //     console.log('GET ->  ' + req.url); // q.idDevice
  //console.log(q);
  let arryFnc = [];
  if (keebus.preCheckEntryKey(q, ['idDevice'])) {
    //     let cursor = db.collection(collection).find(  {'idDevice': q.idDevice,'_id': {$lte: ObjectId(q.a),$gte: ObjectId(q.b)} },{ 'reads':{$elemMatch: {'k': q.param}}}  ).sort();
    let obj = {};
    //let sentObj = {};
    const collection = 'kvalues_' + q.idDevice.substring(2, 5);
    q.steps.forEach(function (step) {
      //console.log('step',step,'int step',parseInt(step));
      arryFnc.push(function (done) {
        let countRecs = function (db, callback) {
          db.collection(collection).count(
            {
              idDevice: q.idDevice,
              _id: { $lte: ObjectId(q.a), $gte: ObjectId(q.b) },
              reads: { $elemMatch: { k: q.key, v: { $gte: parseInt(step) } } },
            },
            function (err, ans) {
              obj[step] = ans;
              done();
            },
          );
        };
        countRecs(db, () => {});
      });
    });
    //https://github.com/caolan/async/blob/v1.5.2/README.md
    async.parallel(arryFnc, () => {
      //obj.steps = obj;
      //sentObj.steps = obj;
      //sentObj.time = [q.b,q.a];
      console.log(obj);
      res.status(200).send(obj);
    });
  } else {
    res.status(200).send([]);
  }
});

//energy calculation --> stored

/* > -------------------- hardware requests --------------------------- */

// app.route('/dialogflow').post((req, res) => {
//     console.log('dialogflow --::::::::-->  ',req.body);
//   res.status(200).send([]); //temp, check https://dialogflow.com/docs/fulfillment on for a proper response
// //res.status(200).send(response);

// })

app.post('/keep-alive', function (req, res) {
  res.sendStatus(200);
});

app.route('/push').post((req, ret) => {
  if (
    req.body.msg !== undefined &&
    req.body.msg != '' &&
    req.body.token != '' &&
    req.body.user != ''
  ) {
    const push =
      new Pushover({ token: req.body.token, user: req.body.user }) || pushobj;
    push.send('Keebus alert', req.body.msg, function (err, res) {
      if (err) {
        console.log('Pushover - we have an error:');
        console.log(err);
        ret.status(200).send({ status: 0 });
      } else {
        console.log('Keebus alert: ' + req.body.msg);
        console.log(res.status);
        ret.status(200).send(res);
        //process.exit();
      }
    });
  } else {
    ret.status(200).send({ status: 0 });
  }
});
let is_valid_email = function (email) {
  return /^.+@.+\..+$/.test(email);
};

// --- Hostinger analytics (visits / downloads) ---
const limiterAnalyticsTrack = new RateLimiterRedis({
  redis: clientRed,
  keyPrefix: 'analytics_track',
  points: 20,
  duration: 60,
});

function intelligenceRequestAuthorized(req) {
  const { isAuthorized } = loadIntelligenceModules().inspection;
  return isAuthorized(req, API_AUTH, API_AUTH_KEY);
}

async function intelligenceMasterRequestAuthorized(req) {
  const { isMasterUser } = loadIntelligenceModules().inspection;
  const user = await tools.isAuthorizedPromise(req);
  return isMasterUser(user);
}

app.get('/api/intelligence/status', (req, res) => {
  let polling;
  try {
    if (!intelligenceRequestAuthorized(req)) {
      return res.status(401).json({ error: 'unauthorized' });
    }
    polling = loadIntelligenceModules().polling;
  } catch (error) {
    return res.status(503).json({ error: 'intelligence module unavailable' });
  }
  const config = polling.getPollingConfig(process.env);
  return res.json({
    enabled: config.enabled,
    mode: config.mode,
    pollIntervalMs: config.pollIntervalMs,
    connected: Boolean(connMongoDB && db),
    pollerActive: Boolean(intelligencePoller),
  });
});

function registerIntelligenceReadRoute(pathname, collectionName, timeField) {
  app.get(pathname, async (req, res) => {
    let inspection;
    try {
      if (!intelligenceRequestAuthorized(req)) {
        return res.status(401).json({ error: 'unauthorized' });
      }
      inspection = loadIntelligenceModules().inspection;
    } catch (error) {
      return res.status(503).json({ error: 'intelligence module unavailable' });
    }
    if (!db) return res.status(503).json({ error: 'database unavailable' });

    try {
      const records = await inspection.readInspectionCollection(
        db,
        collectionName,
        timeField,
        req.query,
      );
      return res.json(records);
    } catch (error) {
      const statusCode = error.statusCode || 500;
      console.error(`Intelligence inspection ${pathname} failed:`, error);
      return res.status(statusCode).json({
        error: statusCode === 400 ? error.message : 'inspection failed',
      });
    }
  });
}

function registerMasterIntelligenceReadRoute(
  pathname,
  collectionName,
  timeField,
) {
  app.get(pathname, async (req, res) => {
    let inspection;
    try {
      if (!(await intelligenceMasterRequestAuthorized(req))) {
        return res.status(401).json({ error: 'unauthorized' });
      }
      inspection = loadIntelligenceModules().inspection;
    } catch (error) {
      return res.status(503).json({ error: 'intelligence module unavailable' });
    }
    if (!db) return res.status(503).json({ error: 'database unavailable' });

    try {
      const records = await inspection.readInspectionCollection(
        db,
        collectionName,
        timeField,
        req.query,
      );
      return res.json(records);
    } catch (error) {
      const statusCode = error.statusCode || 500;
      console.error(
        `Master intelligence inspection ${pathname} failed:`,
        error,
      );
      return res.status(statusCode).json({
        error: statusCode === 400 ? error.message : 'inspection failed',
      });
    }
  });
}

registerIntelligenceReadRoute(
  '/api/intelligence/machine-metrics',
  'machine_metrics',
  'timestamp',
);
registerIntelligenceReadRoute(
  '/api/intelligence/windows',
  'production_windows',
  'windowStart',
);
registerIntelligenceReadRoute(
  '/api/intelligence/runs',
  'production_runs',
  'startTime',
);
registerIntelligenceReadRoute(
  '/api/intelligence/events',
  'production_events',
  'eventStart',
);

registerMasterIntelligenceReadRoute(
  '/api/intelligence/master/machine-metrics',
  'machine_metrics',
  'timestamp',
);
registerMasterIntelligenceReadRoute(
  '/api/intelligence/master/windows',
  'production_windows',
  'windowStart',
);
registerMasterIntelligenceReadRoute(
  '/api/intelligence/master/runs',
  'production_runs',
  'startTime',
);
registerMasterIntelligenceReadRoute(
  '/api/intelligence/master/events',
  'production_events',
  'eventStart',
);

function normalizeBackfillDate(value, endOfDay) {
  const text = String(value || '');
  return /^\d{4}-\d{2}-\d{2}$/.test(text)
    ? `${text}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}Z`
    : text;
}

app.get('/api/intelligence/master/lines', async (req, res) => {
  if (!(await intelligenceMasterRequestAuthorized(req))) {
    return res.status(401).json({ error: 'unauthorized' });
  }
  const { DEVICE_METADATA } = loadIntelligenceModules().metadata;
  return res.json(
    DEVICE_METADATA.filter((item) => item.enabled)
      .map(({ line, deviceId, counterKey }) => ({ line, deviceId, counterKey }))
      .sort((left, right) => left.line.localeCompare(right.line)),
  );
});

app.get('/api/intelligence/master/backfill', async (req, res) => {
  if (!(await intelligenceMasterRequestAuthorized(req))) {
    return res.status(401).json({ error: 'unauthorized' });
  }
  return res.json({
    ...intelligenceBackfill,
    enabled: process.env.INTELLIGENCE_BACKFILL_ENABLED === 'true',
  });
});

app.post('/api/intelligence/master/backfill', async (req, res) => {
  if (!(await intelligenceMasterRequestAuthorized(req))) {
    return res.status(401).json({ error: 'unauthorized' });
  }
  if (process.env.INTELLIGENCE_BACKFILL_ENABLED !== 'true') {
    return res.status(503).json({ error: 'backfill disabled' });
  }
  if (intelligencePoller) {
    return res
      .status(409)
      .json({ error: 'disable intelligence polling before backfill' });
  }

  const body = req.body || {};
  const allLines = body.allLines === true;
  const line = String(body.line || '')
    .trim()
    .toUpperCase();
  const from = normalizeBackfillDate(body.from, false);
  const to = normalizeBackfillDate(body.to, true);
  const batchSize = Number(body.batchSize || 100);
  const delayMs =
    body.delayMs === undefined
      ? Number(process.env.INTELLIGENCE_BACKFILL_DELAY_MS || 10000)
      : Number(body.delayMs);
  if ((!allLines && !line) || !from || !to) {
    return res
      .status(400)
      .json({ error: 'line or allLines, from, and to are required' });
  }
  if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 100) {
    return res
      .status(400)
      .json({ error: 'batchSize must be an integer between 1 and 100' });
  }
  if (!Number.isInteger(delayMs) || delayMs < 0 || delayMs > 60000) {
    return res
      .status(400)
      .json({ error: 'delayMs must be an integer between 0 and 60000' });
  }
  const fromDate = new Date(from);
  const toDate = new Date(to);
  if (
    !Number.isFinite(fromDate.getTime()) ||
    !Number.isFinite(toDate.getTime()) ||
    toDate <= fromDate
  ) {
    return res.status(400).json({ error: 'to must be after from' });
  }

  const result = startIntelligenceBackfill({
    line,
    allLines,
    from,
    to,
    batchSize,
    delayMs,
  });
  if (!result.started) return res.status(409).json({ error: result.reason });
  return res.status(202).json(intelligenceBackfill);
});

app.post('/api/intelligence/master/clear', async (req, res) => {
  let collections;
  try {
    if (!(await intelligenceMasterRequestAuthorized(req))) {
      return res.status(401).json({ error: 'unauthorized' });
    }
    collections = loadIntelligenceModules().collections;
  } catch (error) {
    return res.status(503).json({ error: 'intelligence module unavailable' });
  }
  if (!db) return res.status(503).json({ error: 'database unavailable' });
  if (intelligencePoller || intelligenceBackfill.running) {
    return res
      .status(409)
      .json({
        error: 'stop intelligence polling and backfill before clearing',
      });
  }

  try {
    const deleted = await collections.clearIntelligenceRecords(db);
    return res.json({ deleted });
  } catch (error) {
    console.error('Clear intelligence records failed:', error);
    return res.status(500).json({ error: 'clear failed' });
  }
});

// POST /api/analytics/track  header X-KB-Secret required
// events -> analytics_visits / analytics_downloads
// per-site totals -> analytics_counters { site, visits, downloads }
app.post('/api/analytics/track', async (req, res) => {
  try {
    const { type, site, page, fileName } = req.body || {};

    if (!ANALYTICS_SECRET || req.headers['x-kb-secret'] !== ANALYTICS_SECRET) {
      return res.status(401).json({ error: 'Invalid secret' });
    }
    if (!['visit', 'download'].includes(type) || !site || !page) {
      return res.status(400).json({ error: 'Missing or invalid fields' });
    }
    if (type === 'download' && !fileName) {
      return res
        .status(400)
        .json({ error: 'fileName is required for download events' });
    }
    if (!ANALYTICS_ALLOWED_SITES.includes(site)) {
      return res.status(400).json({ error: 'Unknown site' });
    }

    let ip =
      (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
      req.headers['x-real-ip'] ||
      req.connection.remoteAddress ||
      null;
    if (ip && ip.includes('::ffff:')) ip = ip.split('::ffff:')[1];

    try {
      await limiterAnalyticsTrack.consume(ip || 'unknown');
    } catch (rlRejected) {
      if (!(rlRejected instanceof Error)) {
        return res.status(429).json({ error: 'Too many requests' });
      }
    }

    const collName = ANALYTICS_COLL[type];
    const doc = {
      site,
      page,
      referrer: req.headers.referer || null,
      ip: ip || null,
      userAgent: req.headers['user-agent'] || null,
      createdAt: new Date(),
    };
    if (type === 'download') doc.fileName = fileName;

    await db.collection(collName).insertOne(doc);

    // Separate visit / download counters per website
    const counterRes = await db
      .collection('analytics_counters')
      .findOneAndUpdate(
        { site },
        {
          $inc: type === 'visit' ? { visits: 1 } : { downloads: 1 },
          $setOnInsert:
            type === 'visit' ? { site, downloads: 0 } : { site, visits: 0 },
        },
        { upsert: true, returnDocument: 'after' },
      );
    const counters = counterRes.value || { site, visits: 0, downloads: 0 };

    res.status(200).json({
      ok: true,
      type,
      site,
      page,
      fileName: fileName || undefined,
      visits: counters.visits || 0,
      downloads: counters.downloads || 0,
    });
  } catch (err) {
    console.error('Analytics track error:', err);
    res.status(500).json({ error: 'Failed to record event' });
  }
});

// GET /api/analytics/stats?site=&type=&page=&from=&to=
app.get('/api/analytics/stats', async (req, res) => {
  if (req.headers.authorization !== API_AUTH) {
    return res.status(200).json({ error: 'missing headers' });
  }
  try {
    const { site, type, page, from, to } = req.query;

    // Site-level visit/download counters + IP lists (default)
    if (!type && !page && !from && !to) {
      const filter = site ? { site } : {};
      const counters = await db
        .collection('analytics_counters')
        .find(filter, {
          projection: { _id: 0, site: 1, visits: 1, downloads: 1 },
        })
        .sort({ site: 1 })
        .toArray();

      const results = [];
      for (const c of counters) {
        const visitIps = await db
          .collection(ANALYTICS_COLL.visit)
          .distinct('ip', {
            site: c.site,
            ip: { $ne: null },
          });
        const downloadIps = await db
          .collection(ANALYTICS_COLL.download)
          .distinct('ip', { site: c.site, ip: { $ne: null } });
        results.push({
          site: c.site,
          visits: c.visits || 0,
          downloads: c.downloads || 0,
          visitIps,
          downloadIps,
        });
      }
      return res.json(results);
    }

    // Detailed breakdown from event collections
    const match = {};
    if (site) match.site = site;
    if (page) match.page = page;
    if (from || to) {
      match.createdAt = {};
      if (from) match.createdAt.$gte = new Date(from);
      if (to) match.createdAt.$lte = new Date(to);
    }

    const types = type && ANALYTICS_COLL[type] ? [type] : ['visit', 'download'];

    const results = [];
    for (const t of types) {
      const groupId =
        t === 'download'
          ? { site: '$site', page: '$page', fileName: '$fileName' }
          : { site: '$site', page: '$page' };
      const rows = await db
        .collection(ANALYTICS_COLL[t])
        .aggregate([
          { $match: match },
          {
            $group: {
              _id: groupId,
              count: { $sum: 1 },
              ips: { $addToSet: '$ip' },
            },
          },
          { $sort: { count: -1 } },
        ])
        .toArray();
      rows.forEach((r) => {
        results.push({
          type: t,
          ...r,
          ips: (r.ips || []).filter((ip) => ip != null),
        });
      });
    }

    results.sort((a, b) => b.count - a.count);
    res.json(results);
  } catch (err) {
    console.error('Analytics stats error:', err);
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

app.post('/sendEmail', async (req, ret) => {
  const auth = await tools.isAuthorizedPromise(req);
  const tokenpass =
    auth.exp !== undefined && auth.exp * 1000 > Date.now() ? true : false;
  //console.log('tokenpass',tokenpass)
  if (req.body.to !== undefined && is_valid_email(req.body.to)) {
    const message = {
      from: 'info@keebus.com',
      to: req.body.to,
      subject: req.body.subject || 'Alert message',
      text: req.body.text || 'Test email OK!',
      html: req.body.html || 'Test email OK!',
    };

    if (tokenpass && req.body.id && req.body.img) {
      const filePath = `./statics/QRs/QR_${req.body.id}.png`;
      const base64Data = req.body.img.replace(/^data:image\/png;base64,/, '');
      message.attachments = [
        {
          // data uri as an attachment //ok too
          path: req.body.img,
        },
      ];
      // not necessary now with the mail attachment
      fs.writeFile(filePath, base64Data, 'base64', (err) =>
        console.log('File written successfully.'),
      );
    }
    transporter.sendMail(message, (err, info) => {
      if (err) {
        console.log('Error occurred. ' + err.message);
        ret.status(200).send(false);
        return process.exit(1);
      } else {
        console.log('Message sent: %s', info.messageId);
        ret.status(200).send(true);
      }
    });
    ret.status(200).send(true);
  } else {
    ret.status(200).send(false);
  }
});

//general external use as a bridge
// https://keebus.pro/pusher?title=Test&msg=Hello&id=1970
// app.route('/pusher').get(function(req, ret){
//    if (req.query.msg && req.query.title && req.query.id=='1970'){
//       console.log(req.query);
//       //let pushobj = new Pushover({ token: "agx4pzg6p6o9ft9zsws3in8er5w5w6",user: "umLRXk5PVBa7dWuxK4n2ye6dyDUyZF" });
//       pushobj.send(req.query.title, req.query.msg, function (err, res){
//         if(err){
//             console.log("Pushover - we have an error:");
//             console.log(err);
//             ret.send({status:0});
//         }else{
//             console.log(req.query.title + ": " + req.query.msg);
//             console.log(res.status);
//             ret.send(res);
//             //process.exit();
//         }
//       });
//    } else {
//      ret.status(200).send({status:0});
//    }
// });

app.post('/sendTelegram', async (req, res) => {
  try {
    const resp = await bot.sendMessage(String(req.body.id), req.body.msg, {
      parse_mode: 'HTML',
    });
    console.log('resp :::::::::::::', resp);
    res.status(200).send(true);
  } catch (err) {
    res.status(200).send(false);
  }
});

// http://keebus.com:8000/sendmsg?check=1970&msg=hello&numbers=447446083404
// app.get('/sendmsg', function(req,res){
//   if (parseInt(req.query.check) === 1970) {
//      //  Clickatell SMS
//       const str = clickatellHttpStr +"&to="+ req.query.numbers +"&text=Keebus info \r\n" + req.query.msg;
//       request(str, function(error, response, body) {
//          if (!error && parseInt(response.statusCode) === 200) {
//            if (body.substring(0,3).toLowerCase()==='err') res.status(200).send({error:true}); else res.status(200).send({error:false});
//            console.log(chalk.yellow(" SMS request result: " + body));
//          } else {
//            res.status(200).send({error:true})
//          }
//       })
//      // clockwork.sendSms({ To: req.query.numbers, Content: req.query.msg },
//      //    function(error, resp) {
//      //      if (error) {
//      //          res.status(200).send({error:true});
//      //      } else {
//      //          console.log(chalk.yellow('Message sent',resp.responses[0].id));
//      //          res.status(200).send({error:false});
//      //      }
//      //  });
//   } else {
//     res.status(200).send({error:true})
//   }
//  //  request('https://api.clockworksms.com/http/balance?key='+clockworkAPIKey, function(error, response, body) {
//  //     if (!error && response.statusCode == 200) console.log(chalk.yellow("Clockworksms response -> " + body));
//  //  });
// })

//send SMS //Alli  420721181527 //meu 420792435957
//request("http://api.clickatell.com/http/sendmsg?user=keebus&password=testpassword001&api_id=3617778&to=420792435957&text=" + req.query.msg, function(error, response, body) {
//console.log(body);
//});

// app.get('*', (req,res) => res.redirect('/dashboard'))

// res.sendFile(path.resolve(__dirname) + '/public/app');

/* > ------------------------- sockets ------------------------------- */
// let out=-1;
// let emitter = {};

// // define interactions with client
io.sockets.on('connection', (socket) => {
  console.log(chalk.green(socket.id));
  console.log(
    chalk.bgBlue.white('Client connected: ' + io.engine.clientsCount),
  );

  const address = socket.handshake.address.split('ff:')[1];
  console.log('New connection from :' + address);
  // if (address && address!=='3.121.8.179') {
  //   //const geo = geoip.lookup(address);
  //   //console.log('geoIP :::',geo);
  //   const obj = {IP: address, geo: 0, date: tools.timeConverter(Date.now()) }
  //   keebus.insertRecord('geoIpConn',obj, e =>{})
  // }

  //socket.setMaxListeners(100);
  //let defWidget = {};
  const defWidget = {
    idKey: 'AI',
    name: 'AI',
    type: 'knob',
    scale: 10,
    color: '#9a8286',
    min: 0,
    max: 1000,
  };
  socket.emit('setWidget', defWidget);

  // socket.on('regforevents', data => {

  //    // socket.join(data);
  //     console.log('regforevents -- :',data);

  //   //  io.sockets.in(data).emit('activeregevents',{'id': 'this event' })
  // })

  // io.sockets.emit('activeregevents',{'id': 'this event' })

  socket.on('stopsaction', function (data) {
    console.log('::::::: socket message stops:', data);
    io.emit('stopsreturn', { time: Date.now(), line: data.line });
  });

  socket.on('refresh', function (data) {
    //console.log('------------- refresh ---->',data);
    socket.join(data.idDevice);
    io.sockets.in(data.idDevice).emit('events', {
      idDevice: data.idDevice,
      event: data.event,
      reads: data.reads,
    });
    io.sockets.in(data.idDevice).emit('keepalive', true);
  });

  socket.on('refcompany', function (data) {
    //console.log('------------- socket  refcompany ---->',data);
    socket.join(data.company);
    APIfunctions.unitsgrid(data.company, (ret) => {
      //console.log('refcompany ret',ret);
      if (ret[0] === undefined) ret = [ret];
      io.sockets.in(data.company).emit('response', ret);
    });
  });

  socket.on('setUnit', (data) => {
    //console.log('setUnit -- :',data);

    socket.join(data.id);
    io.sockets
      .in(data.id)
      .emit('activeUnit', { id: data.id, new: '110100001' });

    //   socket.join(data.id);
    //   io.sockets.in(data.id).emit('events',{'idDevice':data.id,'event':'0'});

    // socket.emit('activeUnit',unit);
  });

  // socket.on('waiting room', function (id) {
  //     console.log("socket has joined the waiting room", id);
  //     socket.join("waiting room")
  // })

  // socket.on("waiting room chat", function(payload) {
  //     console.log("waiting room chat:", payload.msg)
  //     // io.to("waiting room").emit('waiting room', payload.msg)
  //     socket.broadcast.to("waiting room").emit('waiting room', payload.msg)
  // })

  //http://stackoverflow.com/questions/10058226/send-response-to-all-clients-except-sender-socket-io

  // socket.on('connect', function(){
  //     console.log(chalk.red(socket.id));
  //     console.log(chalk.bgBlue.white('Client connected: ' + io.engine.clientsCount));
  //   });

  socket.on('disconnect', function () {
    console.log(
      chalk.bgBlue.white(
        'Client disconnected! - Remaining: ' + io.engine.clientsCount,
      ),
    );
    // console.log(chalk.red(socket.id));
    if (parseInt(io.engine.clientsCount) < 1) socket.conn.close();
    //notify others
    //socket.broadcast.to(roomName).emit('user_leave', {user_name: "johnjoe123"});
  });

  socket.on('requestLiveData', (data) => {
    //console.log(chalk.bgGreen('requestLiveData----------'));
    let objMongo = {}; // per-request, must NOT be shared across clients/devices

    if (connMongoDB) {
      if (prevnClients != io.engine.clientsCount) {
        console.log(
          chalk.bgGreen('Clients connected: ' + io.engine.clientsCount),
        );
        prevnClients = io.engine.clientsCount;
      }
      let numMax = 40;
      if (parseInt(io.engine.clientsCount) > numMax) {
        pushobj.send(
          'Keebus alert',
          numMax + ' clients!!!',
          function (err, res) {
            if (err) {
              console.log('We have an error:');
              console.log(err);
              console.log(err.stack);
            } else {
              console.log('Keebus alert: ' + numMax + ' clients');
              console.log(res);
            }
          },
        );
      }
      console.log('request live for ----->', data.idDevice);
      //if (data.idDevice!==undefined && data.uniqueID!==undefined) {
      if (data.idDevice !== undefined) {
        socket.join(data.idDevice); //for specific common unit
        data.idDevice = data.idDevice + '';
        //socket.join(data.uniqueID); //for specific client and time
        const collection = 'kvalues_' + data.idDevice.substring(2, 5);
        const aggregateWidgets = (db, callback) => {
          db.collection(collection)
            .aggregate([
              {
                $match: { idDevice: data.idDevice },
              },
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
            .toArray(function (err, res) {
              let call_order = [];
              async.parallel(
                [
                  (async_cb) => {
                    if (res.length > 0) {
                      res = res[0];
                      //console.log('aggregate result');
                      //console.log(res.reads);
                      //  const counters = res.reads.filter(item => item.k.toUpperCase().indexOf('CN')!=-1); // empty is []
                      if (res)
                        objMongo = {
                          timestamp: keebus.getDateObjectId(res._id),
                          values: res.reads,
                          settings: res.settings,
                        };
                      else objMongo = {};
                      let objsetts = objMongo.settings[0]; // assigned by reference
                      db.collection('alerts')
                        .find({ idDevice: data.idDevice })
                        .toArray(function (error, als) {
                          if (als.length > 0) {
                            als.forEach(function (entry) {
                              //console.log('entry',entry.key);
                              //console.log('objsetts',objsetts);
                              if (entry.key && objsetts && objsetts[entry.key])
                                objsetts[entry.key].alert = entry;
                              //objsetts[entry.key].alert = {'enabled': entry.enabled}; //only info about enabled
                            });
                          }
                          //console.log('liveDataMongo',objMongo);
                        });
                      //callback(res);
                    }
                    call_order.push(1);
                    async_cb(null, 1);
                  },
                  (async_cb) => {
                    //let ts = Math.floor(Date.now()/1000);
                    //let time_now = tools.objectIdFromEpoch(ts);
                    //keebus.getRecords(collection,{'idDevice': idUnit,'_id': {$gte: ObjectId(time_now)}},reads,1,1,function(rq, rs) {
                    //calculate today at 0:00
                    let now = new Date();
                    let tsmd =
                      Date.parse(
                        `${now.getFullYear()}-${
                          now.getMonth() + 1
                        }-${now.getDate()} 00:00:00`,
                      ) / 1000;
                    //             let tsa = Date.parse('2018-07-01 00:00:00')/1000;
                    keebus.getRecordsMap(
                      collection,
                      {
                        idDevice: data.idDevice,
                        _id: { $gte: ObjectId(tsmd) },
                      },
                      { _id: 0 },
                      1,
                      1,
                      function (rq, rs) {
                        objMongo.todaystart = rs;
                        //console.log('todaystart --------------> todaystart',rs);
                        call_order.push(3);
                        async_cb(null, 3);
                      },
                    );
                  },
                ],
                function (err, results) {
                  console.log('call_order', call_order);
                  console.log(results);
                  if (objMongo !== null && results.length == 2)
                    io.sockets
                      .in(data.idDevice)
                      .emit('liveDataMongo', objMongo);
                  //callback(res);
                  //in(data.idDevice) for broadcast to common unit  or  in(data.uniqueID) for broadcast to common unit
                  // done();
                },
              );
            });
        };
        aggregateWidgets(db, () => {});
      }
    }
  });
});

//  app.post('/' + bot.token, (req, res) => {
//   bot.processUpdate(req.body);
//   res.sendStatus(200);
// })

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '/build', 'index.html'));
});

app.use((req, res, next) => {
  res.status(404).send({ error: 'not allowed' });
});
