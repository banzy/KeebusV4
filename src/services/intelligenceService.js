const path = require('path');
const config = require('../config/env');
const { getDb } = require('../config/database');

let intelligenceModules = null;
let intelligencePoller = null;
let intelligencePollingStarting = false;
let intelligenceSchemaReady = false;

function loadIntelligenceModules() {
  if (!intelligenceModules) {
    intelligenceModules = {
      polling: require(path.join(__dirname, '../../intelligence/polling')),
      inspection: require(path.join(__dirname, '../../intelligence/inspection')),
      timelineEngine: require(path.join(__dirname, '../../intelligence/timelineEngine')),
      collections: require(path.join(__dirname, '../../intelligence/collections')),
    };
  }
  return intelligenceModules;
}

const intelligenceService = {
  loadIntelligenceModules,

  getPoller: () => intelligencePoller,
  isSchemaReady: () => intelligenceSchemaReady,

  async maybeStartIntelligencePolling() {
    if (intelligencePoller || intelligencePollingStarting) return;
    if (!config.intelligence.enabled) return;

    let polling;
    try {
      polling = loadIntelligenceModules().polling;
    } catch (error) {
      console.error('Intelligence polling unavailable:', error.message);
      return;
    }

    const pollingConfig = polling.getPollingConfig(process.env);
    const db = getDb();
    if (!pollingConfig.enabled || pollingConfig.mode !== 'polling' || !db) return;

    intelligencePollingStarting = true;
    try {
      intelligencePoller = await polling.initializeIntelligencePolling({
        db,
        config: pollingConfig,
        logger: console,
      });
      intelligenceSchemaReady = Boolean(intelligencePoller);
      console.log('Intelligence polling enabled');
    } catch (error) {
      intelligenceSchemaReady = false;
      console.error('Intelligence polling initialization failed:', error.message);
    } finally {
      intelligencePollingStarting = false;
    }
  },

  processIntelligenceRecord(processorName, record) {
    if (!config.intelligence.enabled || !intelligenceSchemaReady) return;
    const db = getDb();
    if (!db) return;

    try {
      const processor = loadIntelligenceModules().timelineEngine[processorName];
      if (typeof processor === 'function') {
        Promise.resolve(processor(record, { db })).catch((error) => {
          console.error(`Intelligence ${processorName} failed:`, error.message);
        });
      }
    } catch (error) {
      console.error(`Intelligence ${processorName} unavailable:`, error.message);
    }
  },
};

module.exports = intelligenceService;
