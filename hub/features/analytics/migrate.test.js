'use strict';

const assert = require('assert');
const { createFakeDb } = require('../../testing/fakeDb');
const { migrateAnalytics } = require('./migrate');

(async () => {
  const source = createFakeDb('keebus');
  const target = createFakeDb('hub');
  const visit = (id, page) => ({ _id: id, site: 'mysite', page, ip: '1.1.1.1', createdAt: new Date('2026-01-01') });
  source.rows('analytics_visits').push(visit('a', '/home'), visit('b', '/about'));
  source.rows('analytics_downloads').push({ _id: 'd', site: 'mysite', page: '/dl', fileName: 'x.pdf', ip: null });
  source.rows('analytics_counters').push({ site: 'mysite', visits: 10, downloads: 4 });

  // preview writes nothing
  let result = await migrateAnalytics({ source, target, apply: false });
  assert.strictEqual(target.rows('analytics_visits').length, 0);
  assert.strictEqual(target.rows('analytics_counters').length, 0);
  assert.strictEqual(result.events[0].copied, 2);
  assert.deepStrictEqual(result.counters.changed, [{ site: 'mysite', visits: 10, downloads: 4 }]);

  // apply copies events with their ids, and counters
  result = await migrateAnalytics({ source, target, apply: true });
  assert.deepStrictEqual(target.rows('analytics_visits').map((r) => r._id).sort(), ['a', 'b']);
  assert.strictEqual(target.rows('analytics_visits')[0].page, '/home');
  assert.strictEqual(target.rows('analytics_downloads')[0].fileName, 'x.pdf');
  assert.strictEqual(target.rows('analytics_counters')[0].visits, 10);
  assert.strictEqual(target.rows('analytics_counters')[0].downloads, 4);

  // running again changes nothing
  result = await migrateAnalytics({ source, target, apply: true });
  assert.strictEqual(result.events[0].copied, 0);
  assert.deepStrictEqual(result.counters.changed, []);
  assert.strictEqual(target.rows('analytics_visits').length, 2);
  assert.strictEqual(target.rows('analytics_counters')[0].visits, 10);

  // cutover gap: old code records 2 visits and 1 download after the first copy,
  // new code records 3 visits in the hub database. Nothing may be lost or doubled.
  source.rows('analytics_visits').push(visit('c', '/late'));
  source.rows('analytics_counters')[0].visits = 12;
  source.rows('analytics_counters')[0].downloads = 5;
  target.rows('analytics_counters')[0].visits += 3;
  result = await migrateAnalytics({ source, target, apply: true });
  assert.strictEqual(result.events[0].copied, 1);
  assert.strictEqual(target.rows('analytics_visits').length, 3);
  assert.strictEqual(target.rows('analytics_counters')[0].visits, 15);
  assert.strictEqual(target.rows('analytics_counters')[0].downloads, 5);
  result = await migrateAnalytics({ source, target, apply: true });
  assert.strictEqual(target.rows('analytics_counters')[0].visits, 15);

  // the source is never modified
  assert.strictEqual(source.rows('analytics_visits').length, 3);
  assert.strictEqual(source.rows('analytics_counters')[0].visits, 12);

  console.log('analytics migration tests passed');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
