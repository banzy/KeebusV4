'use strict';

const express = require('express');
const { hasApiAuth } = require('../../core/auth');
const { clientIp } = require('../../core/clientIp');
const { createTrackLimiter } = require('./rateLimit');

// Site analytics: visit and download beacons from our websites, plus stats.
// Collections live in the hub database. Names are unchanged from the Keebus
// database they came from, see migrate.js.

const COLL = {
  visit: 'analytics_visits',
  download: 'analytics_downloads',
  counters: 'analytics_counters',
};

function createAnalytics({ getDb, config, getLimiter = createTrackLimiter(getDb) }) {
  const router = express.Router();

  // Browsers on these sites send the beacons and need a CORS grant.
  function corsOrigins() {
    const origins = [];
    for (const site of config.analytics.allowedSites) {
      if (!site || site.includes('://')) continue;
      origins.push(`https://${site}`, `http://${site}`);
    }
    return origins;
  }

  async function init() {
    const db = getDb();
    if (!db) return;
    await db.collection(COLL.visit).createIndex({ site: 1, page: 1, createdAt: -1 });
    await db.collection(COLL.download).createIndex({ site: 1, page: 1, fileName: 1, createdAt: -1 });
    await db.collection(COLL.counters).createIndex({ site: 1 }, { unique: true });
  }

  // POST /track
  router.post('/track', async (req, res) => {
    const db = getDb();
    if (!db) return res.status(503).json({ error: 'database unavailable' });

    try {
      const { type, site, page, fileName } = req.body || {};

      if (!config.analytics.secret || req.headers['x-kb-secret'] !== config.analytics.secret) {
        return res.status(401).json({ error: 'Invalid secret' });
      }
      if (!['visit', 'download'].includes(type) || !site || !page) {
        return res.status(400).json({ error: 'Missing or invalid fields' });
      }
      if (type === 'download' && !fileName) {
        return res.status(400).json({ error: 'fileName is required for download events' });
      }
      if (!config.analytics.allowedSites.includes(site)) {
        return res.status(400).json({ error: 'Unknown site' });
      }

      const ip = clientIp(req);
      try {
        await getLimiter().consume(ip || 'unknown');
      } catch (rlRejected) {
        if (!(rlRejected instanceof Error)) {
          return res.status(429).json({ error: 'Too many requests' });
        }
      }

      const doc = {
        site,
        page,
        referrer: req.headers.referer || null,
        ip: ip || null,
        userAgent: req.headers['user-agent'] || null,
        createdAt: new Date(),
      };
      if (type === 'download') doc.fileName = fileName;

      await db.collection(COLL[type]).insertOne(doc);

      const counterRes = await db.collection(COLL.counters).findOneAndUpdate(
        { site },
        {
          $inc: type === 'visit' ? { visits: 1 } : { downloads: 1 },
          $setOnInsert: type === 'visit' ? { site, downloads: 0 } : { site, visits: 0 },
        },
        { upsert: true, returnDocument: 'after' },
      );
      const counters = counterRes || { site, visits: 0, downloads: 0 };

      return res.status(200).json({
        ok: true,
        type,
        site,
        page,
        fileName: fileName || undefined,
        visits: counters.visits || 0,
        downloads: counters.downloads || 0,
      });
    } catch (err) {
      console.error('Analytics track error:', err.message);
      return res.status(500).json({ error: 'Failed to record event' });
    }
  });

  // GET /stats
  router.get('/stats', async (req, res) => {
    if (!hasApiAuth(req, config)) {
      return res.status(200).json({ error: 'missing headers' });
    }
    const db = getDb();
    if (!db) return res.status(503).json({ error: 'database unavailable' });

    try {
      const { site, type, page, from, to } = req.query;

      if (!type && !page && !from && !to) {
        const filter = site ? { site } : {};
        const counters = await db
          .collection(COLL.counters)
          .find(filter, { projection: { _id: 0, site: 1, visits: 1, downloads: 1 } })
          .sort({ site: 1 })
          .toArray();

        const results = [];
        for (const c of counters) {
          const visitIps = await db.collection(COLL.visit).distinct('ip', { site: c.site, ip: { $ne: null } });
          const downloadIps = await db.collection(COLL.download).distinct('ip', { site: c.site, ip: { $ne: null } });
          results.push({
            site: c.site,
            visits: c.visits || 0,
            downloads: c.downloads || 0,
            visitIps,
            downloadIps,
          });
        }
        return res.json(results);
      }

      const match = {};
      if (site) match.site = site;
      if (page) match.page = page;
      if (from || to) {
        match.createdAt = {};
        if (from) match.createdAt.$gte = new Date(from);
        if (to) match.createdAt.$lte = new Date(to);
      }

      const types = type && COLL[type] && type !== 'counters' ? [type] : ['visit', 'download'];
      const results = [];

      for (const t of types) {
        const groupId =
          t === 'download'
            ? { site: '$site', page: '$page', fileName: '$fileName' }
            : { site: '$site', page: '$page' };

        const rows = await db
          .collection(COLL[t])
          .aggregate([
            { $match: match },
            { $group: { _id: groupId, count: { $sum: 1 }, ips: { $addToSet: '$ip' } } },
            { $sort: { count: -1 } },
          ])
          .toArray();

        rows.forEach((r) => {
          results.push({ type: t, ...r, ips: (r.ips || []).filter((ip) => ip != null) });
        });
      }

      results.sort((a, b) => b.count - a.count);
      return res.json(results);
    } catch (err) {
      console.error('Analytics stats error:', err.message);
      return res.status(500).json({ error: 'Failed to fetch stats' });
    }
  });

  return { router, init, corsOrigins };
}

module.exports = { createAnalytics, COLL };
