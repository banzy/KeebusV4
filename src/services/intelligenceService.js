const path = require('path');
const config = require('../config/env');
const { getDb } = require('../config/database');

// Single door between the server and the intelligence layer. Routes and the
// socket server call only the methods below; each returns at once and never
// throws. The engine is off unless INTELLIGENCE_ENGINE_ENABLED=true, and can be
// stopped at runtime by setting the kv_store key "intelligence:enabled" to "false".

let intelligenceModules = null;
let factDoor = null;
let startRetry = null;
let conversation = null;

function getConversation() {
  if (!conversation) {
    const { createConversation } = require('../../intelligence/facts/conversation');
    conversation = createConversation({ getDb, settings: () => config.productionQuestions,
      readSwitch: async () => {
        const db = getDb();
        if (!db) throw new Error('Production database unavailable');
        const row = await db.collection('kv_store').findOne({ key: 'intelligence:ai:enabled' }, { maxTimeMS: 1000 });
        return row && (!row.expiresAt || new Date(row.expiresAt) > new Date()) ? row.value : null;
      } });
  }
  return conversation;
}

function loadIntelligenceModules() {
  if (!intelligenceModules) {
    intelligenceModules = {
      polling: require(path.join(__dirname, '../../intelligence/polling')),
      inspection: require(path.join(__dirname, '../../intelligence/inspection')),
      timelineEngine: require(path.join(__dirname, '../../intelligence/timelineEngine')),
      collections: require(path.join(__dirname, '../../intelligence/collections')),
      facts: require(path.join(__dirname, '../../intelligence/facts')),
    };
  }
  return intelligenceModules;
}

function alertAdmin(message) {
  // Required lazily so a Telegram problem can never affect loading this service.
  const telegramService = require('./telegramService');
  if (!config.telegram.adminChatId) return null;
  return telegramService.sendMessage(config.telegram.adminChatId, message);
}

async function readKillSwitch(key) {
  const kvStore = require('../config/kvStore');
  return kvStore.getAsync(key);
}

function getDoor() {
  if (factDoor) return factDoor;
  const facts = loadIntelligenceModules().facts;
  const factConfig = facts.getFactConfig({
    timerMs: config.intelligence.pollIntervalMs,
    readBatch: process.env.INTELLIGENCE_READ_BATCH,
  });
  factDoor = facts.createDoor({
    enabled: config.intelligence.enabled,
    config: factConfig,
    getDb,
    createEngine: (db) => facts.createFactEngine({ db, config: factConfig }),
    readKillSwitch,
    alert: alertAdmin,
    logger: console,
  });
  return factDoor;
}

function scheduleStartRetry(delayMs) {
  if (startRetry) return;
  startRetry = setTimeout(() => {
    startRetry = null;
    intelligenceService.maybeStartIntelligencePolling();
  }, delayMs);
  if (typeof startRetry.unref === 'function') startRetry.unref();
}

const intelligenceService = {
  loadIntelligenceModules,
  questionCapabilities: () => getConversation().capabilities(),
  askProduction: (input, identity, signal) => getConversation().ask(input, identity, signal),

  // Kept for the status route: truthy once the engine is running.
  getPoller: () => {
    try {
      return factDoor && factDoor.status().started ? factDoor : null;
    } catch (error) {
      return null;
    }
  },
  isSchemaReady: () => {
    try {
      return Boolean(factDoor && factDoor.status().started);
    } catch (error) {
      return false;
    }
  },

  // Called once by server.js after the database is connected.
  async maybeStartIntelligencePolling() {
    if (!config.intelligence.enabled) return;
    try {
      const door = getDoor();
      const ok = await door.start();
      if (!ok && !door.status().started) {
        scheduleStartRetry(loadIntelligenceModules().facts.FACT_DEFAULTS.breakerCooldownMs);
      }
    } catch (error) {
      console.error('Intelligence start failed:', error.message);
    }
  },

  // Taps in the routes: order snapshots, stop reports and SAP stop types.
  processIntelligenceRecord(processorName, record) {
    if (!config.intelligence.enabled) return;
    try {
      const door = getDoor();
      if (processorName === 'processSapOrder') door.submitOrder(record);
      else if (processorName === 'processStopEvent') door.submitStop(record);
      else if (processorName === 'stopTypes') door.submitStopTypes(record);
    } catch (error) {
      // a tap must never affect the request that triggered it
    }
  },

  // Socket notice from dbwriterAWS that a reading was stored for this device.
  notifyReading(deviceId) {
    if (!config.intelligence.enabled) return;
    try {
      getDoor().notifyReading(deviceId);
    } catch (error) {
      // a notice must never affect the socket handler
    }
  },

  getStatus() {
    try {
      return factDoor ? factDoor.status() : { enabled: config.intelligence.enabled, started: false };
    } catch (error) {
      return { enabled: config.intelligence.enabled, started: false };
    }
  },
};

module.exports = intelligenceService;
