'use strict';
const assert = require('assert');
const express = require('express');
const auth = require('../src/middleware/auth');
const db = require('../src/config/database');
let allowed = false;
auth.intelligenceMasterRequestAuthorized = async () => allowed;
db.getDb = () => ({ collection: () => ({ find: () => {
  const c = { sort: () => c, limit: () => c, maxTimeMS: () => c, toArray: async () => [] };
  return c;
} }) });
async function run() {
  const app = express(); app.use(express.json()); app.use(require('../src/routes/intelligence.routes'));
  const server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  try {
    const url = `http://127.0.0.1:${server.address().port}/api/intelligence/master/questions`;
    const options = { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question: 'overview', line: 'B13', from: '2026-12-03T00:00:00Z', to: '2026-12-03T01:00:00Z' }) };
    assert.equal((await fetch(url, options)).status, 401);
    allowed = true;
    const response = await fetch(url, options);
    assert.equal(response.status, 200);
    assert.match((await response.json()).answer, /No production facts/);
  } finally { await new Promise(resolve => server.close(resolve)); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
