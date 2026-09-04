const { MongoClient } = require('mongodb');
const chalk = require('chalk');
const config = require('./env');

let mainClient = null;
let mainDb = null;
let backupClient = null;
let backupDb = null;

async function connectMain() {
  if (mainDb) return mainDb;

  const url = config.mongo.uri;
  console.log(chalk.blue('Connecting to MongoDB Main...'));

  try {
    mainClient = new MongoClient(url, {
      maxPoolSize: 32,
      minPoolSize: 2,
      serverSelectionTimeoutMS: 5000,
      // MongoDB 3.6 standalone does not support retryable writes; the modern
      // driver enables them by default, which would make writes fail.
      retryWrites: false,
    });

    await mainClient.connect();
    mainDb = mainClient.db(config.mongo.dbName);

    const safeUrl = url.includes('@') ? url.substring(url.indexOf('@') + 1) : url;
    console.log(chalk.keyword('lime')(`MongoDB connected to: ${safeUrl}`));

    // Ensure analytics indexes
    try {
      await mainDb.collection('analytics_visits').createIndex(
        { site: 1, page: 1, createdAt: -1 },
      );
      await mainDb.collection('analytics_downloads').createIndex(
        { site: 1, page: 1, fileName: 1, createdAt: -1 },
      );
      await mainDb.collection('analytics_counters').createIndex(
        { site: 1 },
        { unique: true },
      );
    } catch (idxErr) {
      console.warn('Analytics indexing warning:', idxErr.message);
    }

    return mainDb;
  } catch (err) {
    console.error(chalk.red('MongoDB Main connection FAILED:'), err.message);
    mainClient = null;
    mainDb = null;
    return null;
  }
}

async function connectBackup() {
  if (!config.mongo.backupEnabled || !config.mongo.backupUri) return null;
  if (backupDb) return backupDb;

  try {
    backupClient = new MongoClient(config.mongo.backupUri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      retryWrites: false,
    });
    await backupClient.connect();
    backupDb = backupClient.db(config.mongo.dbName);
    console.log(chalk.keyword('lime')('MongoDB Backup connected.'));
    return backupDb;
  } catch (err) {
    console.error(chalk.red('MongoDB Backup connection FAILED:'), err.message);
    backupClient = null;
    backupDb = null;
    return null;
  }
}

async function initDatabase() {
  await connectMain();
  if (config.mongo.backupEnabled) {
    await connectBackup();
  }
  return { mainDb, backupDb };
}

function getDb() {
  return mainDb;
}

function getBackupDb() {
  return backupDb;
}

function isConnected() {
  return Boolean(mainDb);
}

async function closeDatabase() {
  if (mainClient) {
    await mainClient.close();
    mainClient = null;
    mainDb = null;
  }
  if (backupClient) {
    await backupClient.close();
    backupClient = null;
    backupDb = null;
  }
}

module.exports = {
  initDatabase,
  getDb,
  getBackupDb,
  isConnected,
  closeDatabase,
  connectMain,
};
