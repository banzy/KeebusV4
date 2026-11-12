# Hub

Everything that is not Keebus production telemetry lives here: site analytics
today, AI/LLM features and other endpoints next. It runs inside the same Node
process and the same MongoDB server as Keebus, but is kept apart.

```
hub/
  index.js          the only door: createHub() -> { router, init }
  core/             shared by every feature (config, hub database, auth, client IP)
  features/<name>/  one folder per feature
  testing/          fake database for tests
```

## Rules (checked by `boundaries.test.js`)

- `hub/` never imports Keebus code (`src/`, `intelligence/`, `server.js`). The
  server hands it what it needs, e.g. the MongoDB client.
- A feature imports only its own folder and `hub/core`, never another feature.
  Anything two features need goes into `core/`.
- Keebus code may import from `hub/core` (for example the intelligence layer
  will share one LLM client), but never from a feature.

## Running it

- Mounted in `server.js` before the global middleware and the IP filter. The hub
  has its own CORS, body limit (100 kb) and authentication.
- Data lives in the `HUB_DB_NAME` database (default `hub`) on the same server.
  The MongoDB user in `MONGO_URI` must be allowed to use it.
- Kill switch: `HUB_ENABLED=false`.
- `GET /hub/health` reports `{ ok, db }`.
- Tests: `npm test` (the runner includes `hub/`).

## Features

### analytics

`POST /api/analytics/track` and `GET /api/analytics/stats` (also under
`/hub/analytics/...`). The original URLs stay because browsers on other sites
call them.

Moving the existing data from the `keebus` database to `hub`:

1. `node hub/features/analytics/migrate.js` previews, `--apply` copies.
2. Deploy this version.
3. Run `--apply` again to copy what the old code recorded before the restart.
   Repeat runs are safe and copy nothing new.
4. Once stats look right, drop the old `analytics_*` collections from `keebus`.

Optional: `ANALYTICS_RETENTION_DAYS=<n>` expires individual visit and download
events (they hold visitor IPs) after n days with a TTL index. Unset means keep
everything. The per-site counters are never expired. To stop expiry later, drop
the `createdAt_ttl` index by hand.
