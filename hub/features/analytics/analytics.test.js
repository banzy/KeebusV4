'use strict';

// Behaviour of the public analytics endpoints (POST /api/analytics/track and
// GET /api/analytics/stats). Browser beacons on other sites call these URLs, so
// they must behave the same wherever the code lives. Run with
// `node hub/features/analytics/analytics.test.js`.

const assert = require('assert');
const express = require('express');
const { RateLimiterMemory } = require('rate-limiter-flexible');
const { createFakeDb } = require('../../testing/fakeDb');

process.env.ANALYTICS_SECRET = 's3cret';
process.env.ANALYTICS_ALLOWED_SITES = 'mysite,othersite';
process.env.API_AUTH = 'apikey';

// ---- App builder: the only part that changes when the code moves. ----------
// Built through the hub door, mounted the way server.js mounts it. `db` stands
// for the hub database; the "keebus" database is a separate fake that must stay
// untouched.
function buildApp({ db }) {
  const { createHub } = require('../../index');
  const limiter = new RateLimiterMemory({ keyPrefix: 'test', points: 20, duration: 60 });
  const hub = createHub({
    getClient: () => (db ? { db: () => db } : null),
    overrides: { analytics: { getLimiter: () => limiter } },
  });
  const app = express();
  app.use(hub.router);
  return app;
}
// ----------------------------------------------------------------------------

async function withServer(options, fn) {
  const db = options.db === undefined ? createFakeDb() : options.db;
  const server = buildApp({ db }).listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await fn({ base, db });
  } finally {
    await new Promise((r) => server.close(r));
  }
}

const track = (base, body, headers = {}) =>
  fetch(`${base}/api/analytics/track`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-kb-secret': 's3cret', ...headers },
    body: JSON.stringify(body),
  });

const stats = (base, query = '', auth = 'apikey') =>
  fetch(`${base}/api/analytics/stats${query}`, { headers: auth ? { authorization: auth } : {} });

const visit = { type: 'visit', site: 'mysite', page: '/home' };

(async () => {
  // --- track: validation order and messages ---
  await withServer({}, async ({ base }) => {
    let res = await track(base, visit, { 'x-kb-secret': 'wrong' });
    assert.strictEqual(res.status, 401);
    assert.deepStrictEqual(await res.json(), { error: 'Invalid secret' });

    res = await track(base, { ...visit, type: 'nope' });
    assert.strictEqual(res.status, 400);
    assert.deepStrictEqual(await res.json(), { error: 'Missing or invalid fields' });

    res = await track(base, { type: 'visit', site: 'mysite' });
    assert.strictEqual(res.status, 400);

    res = await track(base, { type: 'download', site: 'mysite', page: '/dl' });
    assert.strictEqual(res.status, 400);
    assert.deepStrictEqual(await res.json(), { error: 'fileName is required for download events' });

    res = await track(base, { ...visit, site: 'unknown' });
    assert.strictEqual(res.status, 400);
    assert.deepStrictEqual(await res.json(), { error: 'Unknown site' });
  });

  // --- track: what gets stored and returned ---
  await withServer({}, async ({ base, db }) => {
    const res = await track(base, visit, {
      'x-forwarded-for': '1.2.3.4, 10.0.0.1',
      'user-agent': 'UA/1',
      referer: 'https://ref.example/',
    });
    assert.strictEqual(res.status, 200);
    const body = await res.json();
    assert.deepStrictEqual(body, { ok: true, type: 'visit', site: 'mysite', page: '/home', visits: 1, downloads: 0 });

    const stored = db.rows('analytics_visits');
    assert.strictEqual(stored.length, 1);
    assert.strictEqual(stored[0].site, 'mysite');
    assert.strictEqual(stored[0].page, '/home');
    assert.strictEqual(stored[0].ip, '1.2.3.4');
    assert.strictEqual(stored[0].userAgent, 'UA/1');
    assert.strictEqual(stored[0].referrer, 'https://ref.example/');
    assert.ok(stored[0].createdAt instanceof Date);
    const counters = db.rows('analytics_counters');
    assert.strictEqual(counters.length, 1);
    assert.strictEqual(counters[0].visits, 1);
    assert.strictEqual(counters[0].downloads, 0);

    const dl = await track(base, { type: 'download', site: 'mysite', page: '/dl', fileName: 'a.pdf' });
    assert.strictEqual(dl.status, 200);
    const dlBody = await dl.json();
    assert.strictEqual(dlBody.fileName, 'a.pdf');
    assert.strictEqual(dlBody.visits, 1);
    assert.strictEqual(dlBody.downloads, 1);
    assert.strictEqual(db.rows('analytics_downloads')[0].fileName, 'a.pdf');
    assert.strictEqual(db.rows('analytics_counters')[0].downloads, 1);
    assert.strictEqual(db.rows('analytics_counters')[0].visits, 1);
  });

  // --- track: rate limit is 20 per minute per IP, then 429 ---
  await withServer({}, async ({ base, db }) => {
    for (let i = 0; i < 20; i += 1) {
      assert.strictEqual((await track(base, visit, { 'x-forwarded-for': '9.9.9.9' })).status, 200);
    }
    const res = await track(base, visit, { 'x-forwarded-for': '9.9.9.9' });
    assert.strictEqual(res.status, 429);
    assert.deepStrictEqual(await res.json(), { error: 'Too many requests' });
    assert.strictEqual(db.rows('analytics_visits').length, 20);
    // another IP is unaffected
    assert.strictEqual((await track(base, visit, { 'x-forwarded-for': '8.8.8.8' })).status, 200);
  });

  // --- stats ---
  await withServer({}, async ({ base, db }) => {
    const add = (type, site, page, ip, fileName, createdAt) => {
      const doc = { site, page, ip, createdAt: new Date(createdAt) };
      if (fileName) doc.fileName = fileName;
      db.rows(type === 'visit' ? 'analytics_visits' : 'analytics_downloads').push(doc);
    };
    add('visit', 'mysite', '/home', '1.1.1.1', null, '2026-01-01T00:00:00Z');
    add('visit', 'mysite', '/home', '2.2.2.2', null, '2026-02-01T00:00:00Z');
    add('visit', 'mysite', '/about', '1.1.1.1', null, '2026-03-01T00:00:00Z');
    add('visit', 'othersite', '/home', null, null, '2026-03-01T00:00:00Z');
    add('download', 'mysite', '/dl', '3.3.3.3', 'a.pdf', '2026-02-01T00:00:00Z');
    db.rows('analytics_counters').push({ site: 'mysite', visits: 3, downloads: 1 });
    db.rows('analytics_counters').push({ site: 'othersite', visits: 1, downloads: 0 });

    // auth failures answer 401 with an error body
    for (const auth of [null, 'wrong']) {
      const res = await stats(base, '', auth);
      assert.strictEqual(res.status, 401);
      assert.deepStrictEqual(await res.json(), { error: 'missing headers' });
    }

    // no filters: one row per site with distinct IP lists, sorted by site
    let res = await stats(base);
    assert.deepStrictEqual(await res.json(), [
      { site: 'mysite', visits: 3, downloads: 1, visitIps: ['1.1.1.1', '2.2.2.2'], downloadIps: ['3.3.3.3'] },
      { site: 'othersite', visits: 1, downloads: 0, visitIps: [], downloadIps: [] },
    ]);
    res = await stats(base, '?site=othersite');
    assert.strictEqual((await res.json()).length, 1);
    // an event for a site with no counter row does not appear in the summary
    db.rows('analytics_visits').push({ site: 'ghost', page: '/', ip: '7.7.7.7', createdAt: new Date() });
    assert.deepStrictEqual((await (await stats(base)).json()).map((r) => r.site), ['mysite', 'othersite']);
    db.rows('analytics_visits').pop();
    // IP lists come back sorted
    db.rows('analytics_visits').push({ site: 'mysite', page: '/x', ip: '0.0.0.9', createdAt: new Date() });
    assert.deepStrictEqual((await (await stats(base, '?site=mysite')).json())[0].visitIps, ['0.0.0.9', '1.1.1.1', '2.2.2.2']);
    db.rows('analytics_visits').pop();

    // filtered: grouped per page, biggest first, visits and downloads together
    res = await stats(base, '?site=mysite');
    assert.deepStrictEqual((await res.json()).map((r) => r.site), ['mysite']); // still the summary
    res = await stats(base, '?site=mysite&type=visit');
    assert.deepStrictEqual(await res.json(), [
      { type: 'visit', _id: { site: 'mysite', page: '/home' }, count: 2, ips: ['1.1.1.1', '2.2.2.2'] },
      { type: 'visit', _id: { site: 'mysite', page: '/about' }, count: 1, ips: ['1.1.1.1'] },
    ]);
    res = await stats(base, '?type=download');
    assert.deepStrictEqual(await res.json(), [
      { type: 'download', _id: { site: 'mysite', page: '/dl', fileName: 'a.pdf' }, count: 1, ips: ['3.3.3.3'] },
    ]);
    // date range, and null IPs are dropped from the lists
    res = await stats(base, '?from=2026-02-15T00:00:00Z&type=visit');
    const rows = await res.json();
    assert.strictEqual(rows.length, 2);
    assert.deepStrictEqual(rows.find((r) => r._id.site === 'othersite').ips, []);
    res = await stats(base, '?page=/dl');
    assert.deepStrictEqual((await res.json()).map((r) => r.type), ['download']);
  });

  // --- database unavailable ---
  await withServer({ db: null }, async ({ base }) => {
    let res = await track(base, visit);
    assert.strictEqual(res.status, 503);
    assert.deepStrictEqual(await res.json(), { error: 'database unavailable' });
    res = await stats(base);
    assert.strictEqual(res.status, 503);
    res = await stats(base, '', 'wrong'); // auth is checked first
    assert.strictEqual(res.status, 401);
    assert.deepStrictEqual(await res.json(), { error: 'missing headers' });
  });

  console.log('analytics behaviour tests passed');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
