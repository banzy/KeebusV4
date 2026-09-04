const express = require('express');
const http = require('http');
const cors = require('cors');
const compression = require('compression');
const chalk = require('chalk');

const config = require('./src/config/env');
const { initDatabase, getDb, getBackupDb, closeDatabase } = require('./src/config/database');
const { initSockets, getIO } = require('./src/sockets');
const pushoverService = require('./src/services/pushoverService');
const {
  safeObjectId,
  ObjectId,
  getUnixTimeObjectId,
  getDateObjectId,
  objectIdFromDate,
  dateFromObjectId,
  objectIdFromEpoch,
} = require('./src/utils/objectId');
const deviceIngestRoutes = require('./src/routes/deviceIngest.routes');

const PORT = process.env.DBWRITER_PORT || process.env.PORT || 50651;
const app = express();

app.use(cors());
app.use(compression());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Mount device telemetry ingestion routes (/request, /delay)
app.use(deviceIngestRoutes);

/**
 * Legacy compatibility tools object
 */
const tools = {
  getUnixTimeObjectId,
  objectIdFromDate,
  objectIdFromEpoch,
  timeConverter(tm) {
    const a = new Date(tm || Date.now());
    const m = String(a.getMinutes()).padStart(2, '0');
    const s = String(a.getSeconds()).padStart(2, '0');
    return `${a.getHours()}:${m}:${s}`;
  },
};

/**
 * Legacy compatibility keebus object
 */
const keebus = {
  IsJsonString(str) {
    try {
      JSON.parse(str);
      return true;
    } catch (e) {
      return false;
    }
  },

  getUnixTimeObjectId,
  getDateObjectId,
  objectIdFromDate,
  dateFromObjectId,

  async getCollectionSize(collectionName, cb) {
    try {
      const db = getDb();
      if (!db) {
        if (cb) cb({ collection: collectionName, size: '0Mb' });
        return { collection: collectionName, size: '0Mb' };
      }
      const stats = await db.command({ collStats: collectionName });
      const sizeMb = Math.round((stats.size || 0) / 1048576) + 'Mb';
      const result = { collection: collectionName, size: sizeMb };
      if (cb) cb(result);
      return result;
    } catch (err) {
      console.error('getCollectionSize error:', err.message);
      const fallback = { collection: collectionName, size: '0Mb', error: err.message };
      if (cb) cb(fallback);
      return fallback;
    }
  },

  async updateOneRecord(collectionName, select, set, cb) {
    try {
      const mainDb = getDb();
      const backupDb = getBackupDb();

      let query = { ...select };
      if (query._id) query._id = safeObjectId(query._id);

      if (mainDb) {
        await mainDb.collection(collectionName).updateOne(query, { $set: set });
        console.log(chalk.yellow(`Document UPDATED in ${collectionName}:`), set);
      }
      if (backupDb) {
        await backupDb
          .collection(collectionName)
          .updateOne(query, { $set: set })
          .catch((e) => console.warn('Backup update error:', e.message));
      }

      if (cb) cb();
      return true;
    } catch (e) {
      console.error('updateOneRecord failed:', e.message);
      if (cb) cb(e);
      return false;
    }
  },

  preCheckEntryKey(obj, keys = []) {
    if (!obj || typeof obj !== 'object') return false;
    for (const key of keys) {
      if (!Object.prototype.hasOwnProperty.call(obj, key) || String(obj[key]).length < 2) {
        return false;
      }
    }
    return true;
  },

  async pushMsg(title, msg, cb) {
    return pushoverService.sendPushover({ title, message: msg }, cb);
  },
};

/**
 * Bootstrap runner when executed standalone (e.g. node dbwriter.js)
 */
async function startDbWriter() {
  console.log(chalk.blue('Starting Keebus DBWriter Ingestion Service...'));

  await initDatabase();

  const server = http.createServer(app);
  initSockets(server);

  server.listen(PORT, () => {
    console.log(chalk.keyword('lime')(`>>> DBWriter listening on port ${PORT} <<<`));
  });

  const shutdown = async (signal) => {
    console.log(chalk.yellow(`\nReceived ${signal}. Shutting down DBWriter...`));
    server.close(() => {
      console.log('DBWriter HTTP server closed.');
    });
    await closeDatabase();
    console.log('Database connections closed. Process exiting.');
    process.exit(0);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  return { app, server };
}

if (require.main === module) {
  startDbWriter().catch((err) => {
    console.error(chalk.red('Fatal DBWriter startup error:'), err);
    process.exit(1);
  });
}

module.exports = {
  app,
  startDbWriter,
  tools,
  keebus,
};
