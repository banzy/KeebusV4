'use strict';

// Explicit live check. Reads configured MongoDB and calls the configured AI.
// Never imported by the offline test runner and never writes to the database.
require('dotenv').config();
const { MongoClient } = require('mongodb');
const config = require('../src/config/env');
const { createConversation } = require('../intelligence/facts/conversation');
const { createProvider } = require('../intelligence/facts/aiProviders');

async function main() {
  const client = new MongoClient(config.mongo.uri, { serverSelectionTimeoutMS: 5000 });
  try {
    await client.connect();
    const db = client.db(config.mongo.dbName);
    const service = createConversation({ getDb: () => db, settings: () => config.productionQuestions,
      readSwitch: async () => {
        const row = await db.collection('kv_store').findOne({ key: 'intelligence:ai:enabled' });
        return row && (!row.expiresAt || new Date(row.expiresAt) > new Date()) ? row.value : null;
      },
      providerFactory: cfg => {
        const provider = createProvider(cfg);
        return { generate: async request => {
          const started = Date.now();
          try {
            const result = await provider.generate(request);
            console.log(JSON.stringify({ providerMs: Date.now() - started, response: result.text }));
            return result;
          } catch (error) {
            console.log(JSON.stringify({ providerMs: Date.now() - started, error: error.message }));
            throw error;
          }
        } };
      } });
    const questions = process.argv.slice(2);
    if (!questions.length) throw new Error('Provide at least one production question.');
    let context = null;
    const history = [];
    for (const question of questions) {
      try {
        const result = await service.ask({ question, line: 'B13', timezone: config.productionQuestions.timezone, context, history: history.slice(-8) }, 'live-check');
        if (result.context) context = result.context;
        history.push({ role: 'user', text: question.slice(0, 800) },
          { role: 'assistant', text: (result.analysis || result.answer || result.clarification || '').slice(0, 800) });
        console.log(JSON.stringify({ question, status: result.status, clarification: result.clarification,
          answer: result.answer, analysis: result.analysis, analysisStatus: result.analysisStatus,
          context: result.context, references: result.references?.map(r => ({ line: r.line, from: r.from, to: r.to })) }));
      } catch (error) { console.log(JSON.stringify({ question, error: error.statusCode ? error.message : 'Live check failed' })); process.exitCode = 1; }
    }
  } finally { await client.close(); }
}
main().catch(() => { console.error('Unable to run live intelligence check. Check database and provider configuration.'); process.exitCode = 1; });
