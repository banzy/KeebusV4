const express = require('express');
const { getDb, isConnected } = require('../config/database');
const config = require('../config/env');
const intelligenceService = require('../services/intelligenceService');
const {
  intelligenceRequestAuthorized,
  intelligenceMasterRequestAuthorized,
  productionQuestionsUser,
} = require('../middleware/auth');

const router = express.Router();

router.post('/api/intelligence/master/overview-insight', async (req, res) => {
  try {
    if (!(await productionQuestionsUser(req))) return res.status(401).json({ error: 'unauthorized' });
    const db = getDb();
    if (!db) return res.status(503).json({ error: 'Production data is unavailable.' });
    res.set('Cache-Control', 'no-store');
    const readSwitch = async () => { const row = await db.collection('kv_store').findOne({ key: 'intelligence:ai:enabled' }, { maxTimeMS: 1000 }); return row && (!row.expiresAt || new Date(row.expiresAt) > new Date()) ? row.value : null; };
    return res.json(await require('../../intelligence/facts/overviewInsight').overviewInsight(db, req.body || {}, config.productionQuestions, readSwitch));
  } catch (e) { return res.status(e.statusCode || 503).json({ error: e.statusCode ? e.message : 'Insight unavailable.' }); }
});

router.get('/api/intelligence/master/context', async (req, res) => {
  try {
    if (!(await productionQuestionsUser(req))) return res.status(401).json({ error: 'unauthorized' });
    const { LINES } = require('../../intelligence/facts/investigate');
    if (!LINES.includes(req.query.line)) return res.status(400).json({ error: 'Choose a configured line.' });
    const db = getDb();
    if (!db) return res.status(503).json({ error: 'Production data is unavailable.' });
    res.set('Cache-Control', 'no-store');
    return res.json(await db.collection('intel_context').find({ line: req.query.line, archived: false }).sort({ createdAt: -1 }).limit(50).maxTimeMS(2000).toArray());
  } catch (_) { return res.status(503).json({ error: 'Unable to load operational context.' }); }
});

router.patch('/api/intelligence/master/context/:id', async (req, res) => {
  try {
    const user = await productionQuestionsUser(req);
    if (!user) return res.status(401).json({ error: 'unauthorized' });
    const db = getDb();
    if (!db) return res.status(503).json({ error: 'Production data is unavailable.' });
    res.set('Cache-Control', 'no-store');
    return res.json(await require('../../intelligence/facts/memory').updateNote(db, req.params.id, req.body, String(user.name || user.id || 'role0')));
  } catch (e) { return res.status(e.statusCode || 503).json({ error: e.statusCode ? e.message : 'Unable to update operational context.' }); }
});

router.post('/api/intelligence/master/context', async (req, res) => {
  try {
    const user = await productionQuestionsUser(req);
    if (!user) return res.status(401).json({ error: 'unauthorized' });
    const db = getDb();
    if (!db) return res.status(503).json({ error: 'Production data is unavailable.' });
    const { saveNote } = require('../../intelligence/facts/memory');
    res.set('Cache-Control', 'no-store');
    return res.status(201).json(await saveNote(db, req.body, String(user.name || user.id || 'role0')));
  } catch (e) { return res.status(e.statusCode || 503).json({ error: e.statusCode ? e.message : 'Unable to save operational context.' }); }
});

router.post('/api/intelligence/master/discover', async (req, res) => {
  try {
    if (!(await productionQuestionsUser(req))) return res.status(401).json({ error: 'unauthorized' });
    const db = getDb();
    if (!db) return res.status(503).json({ error: 'Production data is unavailable.' });
    res.set('Cache-Control', 'no-store');
    const { discover } = require('../../intelligence/facts/discover');
    return res.json(await discover(db, req.body || {}));
  } catch (error) { return res.status(error.statusCode || 503).json({ error: error.statusCode ? error.message : 'Production data is unavailable.' }); }
});

router.get('/api/intelligence/master/assistant', async (req, res) => {
  try {
    if (!(await productionQuestionsUser(req))) return res.status(401).json({ error: 'unauthorized' });
    res.set('Cache-Control', 'no-store');
    return res.json(await intelligenceService.questionCapabilities());
  } catch (_) { return res.status(503).json({ error: 'Production data is unavailable.' }); }
});

router.post('/api/intelligence/master/assistant', async (req, res) => {
  const controller = new AbortController();
  const disconnect = () => { if (!res.writableEnded) controller.abort(); };
  res.on('close', disconnect);
  try {
    const user = await productionQuestionsUser(req);
    if (!user) return res.status(401).json({ error: 'unauthorized' });
    res.set('Cache-Control', 'no-store');
    return res.json(await intelligenceService.askProduction(req.body, String(user.name || user.id || 'role0'), controller.signal));
  } catch (error) {
    const status = error.statusCode || 503;
    return res.status(status).json({ error: error.statusCode ? error.message : 'Production questions are temporarily unavailable.' });
  } finally { res.removeListener('close', disconnect); }
});

// Bounded deterministic questions for the master user; no model or writes.
router.post('/api/intelligence/master/questions', async (req, res) => {
  try {
    if (!(await intelligenceMasterRequestAuthorized(req))) return res.status(401).json({ error: 'unauthorized' });
    const db = getDb();
    if (!db) return res.status(503).json({ error: 'database unavailable' });
    const { answerQuestion } = require('../../intelligence/facts/questions');
    return res.json(await answerQuestion(db, req.body));
  } catch (error) {
    console.error('Intelligence question failed:', error.message);
    return res.status(error.statusCode || 500).json({ error: error.statusCode === 400 ? error.message : 'question failed' });
  }
});

// GET /api/intelligence/status
router.get('/api/intelligence/status', (req, res) => {
  let polling;
  try {
    if (!intelligenceRequestAuthorized(req)) {
      return res.status(401).json({ error: 'unauthorized' });
    }
    polling = intelligenceService.loadIntelligenceModules().polling;
  } catch (error) {
    return res.status(503).json({ error: 'intelligence module unavailable' });
  }

  const pollingConfig = polling.getPollingConfig(process.env);
  const poller = intelligenceService.getPoller();
  return res.json({
    enabled: pollingConfig.enabled,
    mode: pollingConfig.mode,
    pollIntervalMs: pollingConfig.pollIntervalMs,
    connected: Boolean(isConnected() && getDb()),
    pollerActive: Boolean(poller),
    schemaReady: intelligenceService.isSchemaReady(),
    facts: intelligenceService.getStatus(),
  });
});

function registerIntelligenceReadRoute(pathname, collectionName, timeField) {
  router.get(pathname, async (req, res) => {
    let inspection;
    try {
      if (!intelligenceRequestAuthorized(req)) {
        return res.status(401).json({ error: 'unauthorized' });
      }
      inspection = intelligenceService.loadIntelligenceModules().inspection;
    } catch (error) {
      return res.status(503).json({ error: 'intelligence module unavailable' });
    }
    const db = getDb();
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
      console.error(`Intelligence inspection ${pathname} failed:`, error.message);
      return res.status(statusCode).json({
        error: statusCode === 400 ? error.message : 'inspection failed',
      });
    }
  });
}

function registerMasterIntelligenceReadRoute(pathname, collectionName, timeField) {
  router.get(pathname, async (req, res) => {
    let inspection;
    try {
      if (!(await intelligenceMasterRequestAuthorized(req))) {
        return res.status(401).json({ error: 'unauthorized' });
      }
      inspection = intelligenceService.loadIntelligenceModules().inspection;
    } catch (error) {
      return res.status(503).json({ error: 'intelligence module unavailable' });
    }
    const db = getDb();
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
      console.error(`Master intelligence inspection ${pathname} failed:`, error.message);
      return res.status(statusCode).json({
        error: statusCode === 400 ? error.message : 'inspection failed',
      });
    }
  });
}

// Standard inspection routes
registerIntelligenceReadRoute('/api/intelligence/machine-metrics', 'machine_metrics', 'timestamp');
registerIntelligenceReadRoute('/api/intelligence/windows', 'production_windows', 'windowStart');
registerIntelligenceReadRoute('/api/intelligence/runs', 'production_runs', 'startTime');
registerIntelligenceReadRoute('/api/intelligence/events', 'production_events', 'eventStart');

// Real-time fact collections (intelligence/facts)
registerIntelligenceReadRoute('/api/intelligence/facts/segments', 'intel_segments', 'start');
registerIntelligenceReadRoute('/api/intelligence/facts/stops', 'intel_stops', 'start');
registerIntelligenceReadRoute('/api/intelligence/facts/stop-reports', 'intel_stop_reports', 'start');
registerIntelligenceReadRoute('/api/intelligence/facts/orders', 'intel_order_runs', 'lastSeen');
registerIntelligenceReadRoute('/api/intelligence/facts/stop-codes', 'intel_stop_codes', 'seenAt');

// Master inspection routes
registerMasterIntelligenceReadRoute('/api/intelligence/master/machine-metrics', 'machine_metrics', 'timestamp');
registerMasterIntelligenceReadRoute('/api/intelligence/master/windows', 'production_windows', 'windowStart');
registerMasterIntelligenceReadRoute('/api/intelligence/master/runs', 'production_runs', 'startTime');
registerMasterIntelligenceReadRoute('/api/intelligence/master/events', 'production_events', 'eventStart');

// POST /api/intelligence/master/clear
router.post('/api/intelligence/master/clear', async (req, res) => {
  let collections;
  try {
    if (!(await intelligenceMasterRequestAuthorized(req))) {
      return res.status(401).json({ error: 'unauthorized' });
    }
    collections = intelligenceService.loadIntelligenceModules().collections;
  } catch (error) {
    return res.status(503).json({ error: 'intelligence module unavailable' });
  }

  const db = getDb();
  if (!db) return res.status(503).json({ error: 'database unavailable' });

  try {
    const deleted = await collections.clearIntelligenceRecords(db);
    return res.json({ deleted });
  } catch (error) {
    console.error('Clear intelligence records failed:', error.message);
    return res.status(500).json({ error: 'clear failed' });
  }
});

module.exports = router;
