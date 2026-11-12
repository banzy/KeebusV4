'use strict';

// Wiring of the hub door: mounting, kill switch, CORS, aliases, hub database.

const assert = require('assert');
const express = require('express');
const { createFakeDb } = require('./testing/fakeDb');
const { createHub } = require('./index');

const env = {
  ANALYTICS_SECRET: 's3cret',
  ANALYTICS_ALLOWED_SITES: 'mysite',
  API_AUTH: 'apikey',
  HUB_DB_NAME: 'hubdb',
};

async function withHub(options, fn) {
  const keebusDb = createFakeDb('keebus');
  const hubDb = createFakeDb('hubdb');
  const requested = [];
  const client = { db: (name) => { requested.push(name); return name === 'hubdb' ? hubDb : keebusDb; } };
  const hub = createHub({
    getClient: () => (options.noClient ? null : client),
    extraCorsOrigins: ['https://keebus.pro'],
    env: { ...env, ...options.env },
  });
  const app = express();
  app.use(hub.router);
  app.use((req, res) => res.status(404).json({ error: 'not allowed' }));
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await fn({ base, hub, keebusDb, hubDb, requested });
  } finally {
    await new Promise((r) => server.close(r));
  }
}

const post = (base, path, body, headers = {}) =>
  fetch(`${base}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-kb-secret': 's3cret', ...headers },
    body: JSON.stringify(body),
  });

(async () => {
  // health, and data lands in the hub database only
  await withHub({}, async ({ base, keebusDb, hubDb, requested }) => {
    const health = await (await fetch(`${base}/hub/health`)).json();
    assert.deepStrictEqual(health, { ok: true, db: true });

    const body = { type: 'visit', site: 'mysite', page: '/' };
    assert.strictEqual((await post(base, '/api/analytics/track', body)).status, 200);
    assert.strictEqual((await post(base, '/hub/analytics/track', body)).status, 200); // alias
    assert.strictEqual(hubDb.rows('analytics_visits').length, 2);
    assert.strictEqual(keebusDb.rows('analytics_visits').length, 0);
    assert.ok(requested.length > 0 && requested.every((n) => n === 'hubdb'), 'only the hub database is opened');
  });

  // no database connection yet
  await withHub({ noClient: true }, async ({ base }) => {
    assert.deepStrictEqual(await (await fetch(`${base}/hub/health`)).json(), { ok: true, db: false });
    const res = await post(base, '/api/analytics/track', { type: 'visit', site: 'mysite', page: '/' });
    assert.strictEqual(res.status, 503);
  });

  // CORS: analytics sites and the configured Keebus origins pass, others do not
  await withHub({}, async ({ base }) => {
    const preflight = (origin) =>
      fetch(`${base}/api/analytics/track`, {
        method: 'OPTIONS',
        headers: { origin, 'access-control-request-method': 'POST' },
      });
    assert.strictEqual((await preflight('https://mysite')).headers.get('access-control-allow-origin'), 'https://mysite');
    assert.strictEqual((await preflight('https://keebus.pro')).headers.get('access-control-allow-origin'), 'https://keebus.pro');
    assert.strictEqual((await preflight('https://evil.example')).headers.get('access-control-allow-origin'), null);
  });

  // own body limit (100kb): a big beacon is refused before it reaches the handler
  await withHub({}, async ({ base, hubDb }) => {
    const res = await post(base, '/api/analytics/track', { type: 'visit', site: 'mysite', page: 'x'.repeat(200 * 1024) });
    assert.strictEqual(res.status, 413);
    assert.strictEqual(hubDb.rows('analytics_visits').length, 0);
  });

  // init creates the analytics indexes in the hub database and never throws
  await withHub({}, async ({ hub, hubDb }) => {
    let created = 0;
    for (const name of ['analytics_visits', 'analytics_downloads', 'analytics_counters']) {
      const coll = hubDb.collection(name);
      coll.createIndex = async () => { created += 1; };
    }
    await hub.init();
    assert.strictEqual(created, 3);
  });
  await withHub({ noClient: true }, async ({ hub }) => { await hub.init(); });

  // optional retention: TTL index on events only, and an existing index with
  // another lifetime is updated instead of failing
  await withHub({}, async ({ hub, hubDb }) => {
    const ttl = [];
    for (const name of ['analytics_visits', 'analytics_downloads', 'analytics_counters']) {
      hubDb.collection(name).createIndex = async (key, options = {}) => {
        if (options.expireAfterSeconds) ttl.push([name, options.expireAfterSeconds]);
      };
    }
    await hub.init();
    assert.deepStrictEqual(ttl, []); // off unless configured
  });
  await withHub({ env: { ANALYTICS_RETENTION_DAYS: '30' } }, async ({ hub, hubDb }) => {
    const ttl = [];
    const commands = [];
    hubDb.command = async (cmd) => { commands.push(cmd); };
    for (const name of ['analytics_visits', 'analytics_downloads', 'analytics_counters']) {
      hubDb.collection(name).createIndex = async (key, options = {}) => {
        if (options.expireAfterSeconds) {
          ttl.push([name, options.expireAfterSeconds]);
          if (name === 'analytics_downloads') { const e = new Error('conflict'); e.code = 85; throw e; }
        }
      };
    }
    await hub.init();
    assert.deepStrictEqual(ttl, [['analytics_visits', 2592000], ['analytics_downloads', 2592000]]);
    assert.deepStrictEqual(commands, [{ collMod: 'analytics_downloads', index: { name: 'createdAt_ttl', expireAfterSeconds: 2592000 } }]);
  });

  // kill switch: nothing is mounted
  await withHub({ env: { HUB_ENABLED: 'false' } }, async ({ base, hub }) => {
    assert.strictEqual((await fetch(`${base}/hub/health`)).status, 404);
    assert.strictEqual((await post(base, '/api/analytics/track', { type: 'visit', site: 'mysite', page: '/' })).status, 404);
    await hub.init();
  });

  console.log('hub wiring tests passed');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
