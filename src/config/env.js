require('dotenv').config({ quiet: true });
const path = require('path');

if (process.env.HIDE_CONSOLE === 'true') {
  console.log('Warning: console OFF!', new Date().toISOString());
  console.log = function () {};
}

const parseBool = (val, defaultVal = false) => {
  if (val === undefined || val === null) return defaultVal;
  return String(val).toLowerCase() === 'true' || String(val) === '1';
};

const parseIntDefault = (val, defaultVal) => {
  const parsed = parseInt(val, 10);
  return isNaN(parsed) ? defaultVal : parsed;
};

const parseArray = (val, defaultVal = []) => {
  if (!val) return defaultVal;
  return String(val)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
};

const defaultWhiteIPs = [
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
  '109.81.0.240',
];

const config = {
  env: process.env.NODE_ENV || 'development',
  isProduction: (process.env.NODE_ENV || '').toLowerCase() === 'production',

  server: {
    port: parseIntDefault(process.env.PORT, 50651),
    sslPort: parseIntDefault(process.env.SSLPORT, 56712),
    useSSL: parseBool(process.env.USE_SSL, false),
  },

  ssl: {
    certPath:
      process.env.SSL_CERT_PATH ||
      path.join(__dirname, '../../certif/keebus.pro-0001/fullchain.pem'),
    keyPath:
      process.env.SSL_KEY_PATH ||
      path.join(__dirname, '../../certif/keebus.pro-0001/privkey.pem'),
    localCertPath:
      process.env.LOCAL_SSL_CERT ||
      path.join(__dirname, '../../localcert/certkeebus.pem'),
    localKeyPath:
      process.env.LOCAL_SSL_KEY ||
      path.join(__dirname, '../../localcert/key.pem'),
  },

  mongo: {
    uri:
      process.env.MONGO_URI ||
      'mongodb://user:pw@127.0.0.1:27017/keebus?authSource=admin',
    dbName: process.env.MONGO_DB_NAME || 'keebus',
    backupUri: process.env.BACKUP_MONGO_URI || '',
    backupEnabled: parseBool(process.env.BACKUP_ENABLED, false),
  },

  security: {
    jwtKeyPath:
      process.env.JWT_KEY_PATH ||
      path.join(__dirname, '../../cert/tokenkey.pem'),
    cryptrSecret: process.env.CRYPTR_SECRET || '0',
    apiAuth: process.env.API_AUTH || '0',
    apiAuthKey: process.env.API_AUTH_KEY || '',
    analyticsSecret: process.env.ANALYTICS_SECRET || '',
    analyticsAllowedSites: parseArray(process.env.ANALYTICS_ALLOWED_SITES, [
      'mysite',
    ]),
    whiteIPs: parseArray(process.env.WHITE_IPS, defaultWhiteIPs),
    rangeIp: process.env.RANGE_IP || '109.81.',
    rangeIpTemp: process.env.RANGE_IP_TEMP || '147.161.',
    tokenChovi: process.env.TOKEN_CHOVI || '',
  },

  particle: {
    apiUrl:
      process.env.PARTICLE_API_URL || 'https://api.particle.io/v1/devices',
    token: process.env.PARTICLE_TOKEN || '0',
    altToken: process.env.PARTICLE_ALT_TOKEN || '0',
    altUnits: parseArray(process.env.PARTICLE_ALT_UNITS, ['0']),
  },

  sap: {
    chvHost: process.env.CHVHOST || '',
    chvAuth: process.env.CHVAUTH || '',
  },

  telegram: {
    token: process.env.TELEGRAM_TOKEN || '',
    cryptoToken: process.env.TELEGRAM_CRYPTO_TOKEN || '',
    groupId: process.env.TELEGRAM_GROUP_ID || '-1001417099841',
    adminChatId: process.env.TELEGRAM_ADMIN_CHAT_ID || 0,
    restartAlert: parseBool(process.env.RESTART_ALERT, false),
  },

  smtp: {
    host: process.env.SMTP_HOST || 'smtp.hostinger.com',
    port: parseIntDefault(process.env.SMTP_PORT, 465),
    secure: parseBool(process.env.SMTP_SECURE, true),
    user: process.env.SMTP_USER || 'info@keebus.com',
    pass: process.env.SMTP_PASS || '',
  },

  pushover: {
    token: process.env.PUSHOVER_TOKEN || '',
    user: process.env.PUSHOVER_USER || '',
  },

  intelligence: {
    enabled: parseBool(process.env.INTELLIGENCE_ENGINE_ENABLED, false),
    pollBatchSize: parseIntDefault(
      process.env.INTELLIGENCE_POLL_BATCH_SIZE,
      10,
    ),
    pollIntervalMs: parseIntDefault(
      process.env.INTELLIGENCE_POLL_INTERVAL_MS,
      10000,
    ),
  },

  misc: {
    orderLogEnabled: parseBool(process.env.ORDER_LOG_ENABLED, true),
    statusMonitor: parseBool(process.env.EXPRESS_STATUS_MONITOR, false),
  },
};

module.exports = config;
