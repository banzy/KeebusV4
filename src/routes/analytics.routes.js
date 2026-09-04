const express = require('express');
const config = require('../config/env');
const { getDb } = require('../config/database');
const { getLimiterAnalyticsTrack } = require('../middleware/rateLimiter');
const { getClientIp } = require('../middleware/ipFilter');

const router = express.Router();
const ANALYTICS_COLL = {
  visit: 'analytics_visits',
  download: 'analytics_downloads',
};

// POST /api/analytics/track
router.post('/api/analytics/track', async (req, res) => {
  const db = getDb();
  if (!db) return res.status(503).json({ error: 'database unavailable' });

  try {
    const { type, site, page, fileName } = req.body || {};

    if (!config.security.analyticsSecret || req.headers['x-kb-secret'] !== config.security.analyticsSecret) {
      return res.status(401).json({ error: 'Invalid secret' });
    }
    if (!['visit', 'download'].includes(type) || !site || !page) {
      return res.status(400).json({ error: 'Missing or invalid fields' });
    }
    if (type === 'download' && !fileName) {
      return res.status(400).json({ error: 'fileName is required for download events' });
    }
    if (!config.security.analyticsAllowedSites.includes(site)) {
      return res.status(400).json({ error: 'Unknown site' });
    }

    const ip = getClientIp(req);
    const limiter = getLimiterAnalyticsTrack();

    try {
      await limiter.consume(ip || 'unknown');
    } catch (rlRejected) {
      if (!(rlRejected instanceof Error)) {
        return res.status(429).json({ error: 'Too many requests' });
      }
    }

    const collName = ANALYTICS_COLL[type];
    const doc = {
      site,
      page,
      referrer: req.headers.referer || null,
      ip: ip || null,
      userAgent: req.headers['user-agent'] || null,
      createdAt: new Date(),
    };
    if (type === 'download') doc.fileName = fileName;

    await db.collection(collName).insertOne(doc);

    const counterRes = await db.collection('analytics_counters').findOneAndUpdate(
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

// GET /api/analytics/stats
router.get('/api/analytics/stats', async (req, res) => {
  if (req.headers.authorization !== config.security.apiAuth) {
    return res.status(200).json({ error: 'missing headers' });
  }
  const db = getDb();
  if (!db) return res.status(503).json({ error: 'database unavailable' });

  try {
    const { site, type, page, from, to } = req.query;

    if (!type && !page && !from && !to) {
      const filter = site ? { site } : {};
      const counters = await db
        .collection('analytics_counters')
        .find(filter, { projection: { _id: 0, site: 1, visits: 1, downloads: 1 } })
        .sort({ site: 1 })
        .toArray();

      const results = [];
      for (const c of counters) {
        const visitIps = await db
          .collection(ANALYTICS_COLL.visit)
          .distinct('ip', { site: c.site, ip: { $ne: null } });
        const downloadIps = await db
          .collection(ANALYTICS_COLL.download)
          .distinct('ip', { site: c.site, ip: { $ne: null } });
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

    const types = type && ANALYTICS_COLL[type] ? [type] : ['visit', 'download'];
    const results = [];

    for (const t of types) {
      const groupId =
        t === 'download'
          ? { site: '$site', page: '$page', fileName: '$fileName' }
          : { site: '$site', page: '$page' };

      const rows = await db
        .collection(ANALYTICS_COLL[t])
        .aggregate([
          { $match: match },
          {
            $group: {
              _id: groupId,
              count: { $sum: 1 },
              ips: { $addToSet: '$ip' },
            },
          },
          { $sort: { count: -1 } },
        ])
        .toArray();

      rows.forEach((r) => {
        results.push({
          type: t,
          ...r,
          ips: (r.ips || []).filter((ip) => ip != null),
        });
      });
    }

    results.sort((a, b) => b.count - a.count);
    return res.json(results);
  } catch (err) {
    console.error('Analytics stats error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

module.exports = router;
