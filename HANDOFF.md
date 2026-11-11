# KeebusV4 — Handoff

Written 2026-11-11 from the repo at `/Users/vip/dev/KeebusV4` (checked at HEAD `b772f2b1`; HEAD is now `d585f80f`, which adds this file and `.mcp.json`) and two Claude Code threads:
"V4/dbwriterAWS initial results" (11 Nov) and "API request authorization issue" (2 Nov, covers work from mid-Oct).
Only those two threads mention the intelligence layer by name. The intelligence code itself (commit `fdbdf0ac`, "intel beta 2", 8 Oct) was built in a session I did not read, so that section comes from the code and README, not from a conversation.

Secrets: none are included here. An `API_AUTH` value was pasted in plain text in one thread. Treat it as exposed and rotate it.

---

## 1. What this project is

Keebus is an industrial IoT platform for factory production lines. Devices send counter readings by UDP/HTTP. A Node backend stores them in MongoDB, and a React app (CoreUI, Highcharts) shows live values, orders and stops. Tablets record stop reasons. Stops are forwarded to SAP as incident tickets.

KeebusV4 is the rewrite of **keebusV3**, a monolith that is still running in production. V3 and V4 are being run side by side during migration.

| | V3 (running in production) | V4 (this repo) |
|---|---|---|
| API + sockets | `keebusAmazon.js` (~180 KB monolith), HTTPS on `SSLPORT` 56712 | `server.js` + `src/` (Express, modular) |
| Device intake | `dbwriterAWS.js`, UDP+HTTP on `PORT` 50651 | `dbwriterAWS.js`, same ports |
| Cache / KV | Redis | Mongo-backed `kv_store` collection (`src/config/kvStore.js`) |
| socket.io | server v2.3.0, client v2.3.1 | server v4; client downgraded to `^2.3.1` (see 4.1) |
| Process manager | PM2 (`dbwriterAWS`, `keebusAmazon`) | PM2 via `ecosystem.config.js` |

`keebusAmazon.js` is gitignored in this repo. The legacy files live in the sibling folder `/Users/vip/dev/keebusV3`.

## 2. Repo map

- `server.js` — API process. Chooses HTTPS (port `SSLPORT` 56712) or HTTP (port `PORT`) from `USE_SSL`.
- `dbwriterAWS.js` — device intake (UDP + HTTP), writes `kvalues_<company>`, opens a socket.io client to `SOCKET_UPSTREAM_URL` (default `https://keebus.pro`) to notify the API server.
- `src/config/` — `env.js` (all env parsing, defaults), `database.js`, `kvStore.js`, `ssl.js`.
- `src/routes/` — about 60 endpoints, among them `telemetry` (`/api/current`, `/api/unitsgrid`, `/api/valuesByUnit`), `sap` (`/SAP_crea_ticket`, `/SAP_tipos_inc`), `orders`, `admin`, `auth`, `analytics`, `intelligence`.
- `src/services/` — `sapService.js`, `atomicTimeService.js` (DST/time), `intelligenceService.js`, Telegram, e-mail, Pushover, Particle.
- `src/middleware/` — `auth.js`, `ipFilter.js` (global IP whitelist), `rateLimiter.js`.
- `source/` — React frontend (built with Vite into `build/`, which is gitignored).
- `intelligence/` — the production-analytics layer (section 5).
- `scripts/run-tests.js` — `npm test`.

## 3. Environment and deployment facts

- Production host: bitnami Ubuntu box, repo at `/home/bitnami/V4`, MongoDB 8.0 (migrated from 3.6). `ecosystem.config.js` still points at `/home/ubuntu/v4`, which does not match.
- Ports: `PORT=50651` (device writer), `SSLPORT=56712` (API over HTTPS), `KEEBUS_API_PORT=3000` / `DBWRITER_PORT=50651` (V4 names, see `.env.example`).
- `USE_SSL` defaults to `false`. With it unset, `server.js` falls into HTTP mode on 50651 and collides with `dbwriterAWS` (`EADDRINUSE`). Set `USE_SSL=true` on the host to get 56712.
- TLS cert on the host is `/etc/letsencrypt/live/keebus.pro-0001/{fullchain,privkey}.pem`, set through `SSL_CERT_PATH` / `SSL_KEY_PATH`. The copy in the repo's `certif/` expired in April 2022. After pointing at the live cert, `server.js` started cleanly on 56712.
- `.env.example` says HTTPS is terminated by AWS in front of the instance. That is not how the current bitnami host runs. Decide which model V4 will use and fix whichever file is wrong.
- Never committed (gitignored): `.env*`, `cert/`, `certif/`, `localcert/`, `logs/`, `build/`, `*.pem`.
- Auth keys in `env.js`: `API_AUTH` (used by `/api/current`), `API_AUTH_KEY` (accepted by admin routes and intelligence inspection). `API_AUTH` falls back to `'0'` if unset.
- Rate limit on `/api/current`: 5 failed auth attempts per hour blocks the IP for 24 hours, stored in Mongo `rate_limits`. Clear with `POST /admin/reset-rate-limit`.

## 4. Work done in the threads, and what is still open

### 4.1 V4/dbwriterAWS cannot reach the V3 server (11 Nov)
- Symptom: V4 `dbwriterAWS` printed `upstream socket error: server error`. Writes to Mongo worked.
- Cause found: socket.io protocol mismatch. V3 `keebusAmazon.js` is a socket.io v2 server. V4 used `socket.io-client` 4.8.3, which cannot handshake with a v2 server.
- Change made: `socket.io-client` set to `^2.3.1` in `package.json` and the `require` in `dbwriterAWS.js` updated for the v2 export shape. A load check and `node -c` passed. The server-side `socket.io` stays at v4.
- **Not confirmed:** the thread ends before the user ran `npm run dbwriter` against the live server. The expected success line is `socket connected SSL keebus.pro`. Note the downgrade targets V3's `keebusAmazon.js`. V4 `server.js` runs socket.io v4, and a v4 server normally rejects v2 clients unless `allowEIO3` is set (not checked in this repo). When `server.js` replaces V3, move the client back to v4 or enable that option.
- The "missing" Redis and `Keebus Server: 4.10` startup lines are expected. V4 removed Redis on purpose.

### 4.2 `/api/current` and the `c=` company mode (2 Nov)
- The V3 behaviour was `GET /api/current?c=016`, returning all units and values for a company. The V4 route only took `?id=<full device id>`.
- Restored in `src/routes/telemetry.routes.js`: the `c=` company mode and the `API_AUTH_KEY` check, with `id=` mode kept.
- **Not confirmed:** whether it was tested after a restart. The suggested check is `curl -i 'https://keebus.pro/api/current?c=016' --header 'Authorization: <API_AUTH_KEY value>'`. Each wrong attempt uses one of the 5 hourly tries.
- The company code is `idDevice.substring(2, 5)` (the same rule is in `intelligence/polling.js:25`), so device `110100005` belongs to company `010` and reads from `kvalues_010`. A bare `016` passed as `id=` gives company `6`, which has no collection, and returns `[]`.

### 4.3 SAP ticket creation
- **Logging:** `createIncid` in `src/services/sapService.js` now builds the body once, logs that exact string to `logs/sap_body_sent.log` and sends the same string. A copy is stored in the `SAP_ticket` collection (`kind: 'body_sent'`). The older `sap_create_ticket_attempts.log` is metadata only and never held the body.
- **`aufnr` as string:** SAP shows order `0` for tickets that left Keebus with a numeric order. `src/routes/sap.routes.js` now sends `aufnr` as a string, and `0`, `null`, `undefined` or `""` become `"0"` (commit `b772f2b1`).
- **Open, unresolved:** tickets from 28 Oct (lines B42, B51, B41) arrived with order 0 after the string change, which has never been confirmed as deployed. The user says the problem began with the **MongoDB 3.6 → 8.0 migration**. Checks suggested but not yet reported back:
  - `db.orders_010.aggregate([{ $group: { _id: { $type: "$ref" }, n: { $sum: 1 } } }])` to see how `ref` is stored now. Run on the **local** copy on 11 Nov: all 1,138,738 documents have `ref` as a string. That says nothing about production after the 3.6 → 8.0 migration, so run it there too.
  - A sample of recent `orders_010` records and the empty-order case for the failing lines.
  - Whether `mongodb@^5.9.2` is supported against MongoDB 8.0, since a driver change could alter how numbers are read.
  - The frontend sends `ref: 0` when no order is loaded (`source/views/Stops/Stops.js:622`), and `parseInt` gives `NaN` which JSON turns into `null`.
  - Ask the SAP team what payload they actually received.
- **Flagged, not investigated:** a SAP log line showed `tmstart` shifted by 3600 s on 15 Oct, when Spain was still on summer time (offset should be 7200). `getDST()` in `src/services/atomicTimeService.js` starts as `false` and changes only from the atomic-time lookup or the cached DST value. A failed lookup would give the winter offset. The log also showed `WorldTimeAPI lookup failed: read ECONNRESET` at startup on the host. SAP may also treat this as a one-hour error on every ticket.
- "We have lost one day": this was not clarified. The only finding was that the new logging was committed on 14 Oct, so no earlier records exist.

### 4.4 Housekeeping from the threads
- Uncommitted at the time of the 2 Nov thread: the whitelist IP change in `src/config/env.js`. `WHITE_IPS` in the server environment overrides that default list. `/api/current` skips the IP filter entirely, so the whitelist never affected it.
- Frontend build is not deployed in `/home/bitnami/V4`, which is why `GET /` returns 404 there.

## 5. Intelligence layer (`intelligence/`)

Purpose: turn raw counter readings into production metrics per line, runs per order, and downtime events.

Data flow (from `intelligence/README.md` and the code):
1. Source of truth is `kvalues_<company>` (currently `kvalues_010`). `deviceMetadata.js` maps each device counter (`CN1`, `CN2`, `CN3`) to a production line, for example device `110100005` → B12 and B13. There are 8 devices and 16 lines.
2. A reading produces one `machine_metrics` row per enabled line and updates that line's `production_windows` row (window size 60 s by default). A matching `production_runs` row links the metric to an order.
3. Tablet stop records feed `production_events`. Those, and the runs, are separate stages.
4. `timelineEngine/` holds the processors: `processMachineReading`, `processSapOrder`, `processStopEvent`, `resolveContext`, `updateProductionRun`, `updateProductionWindow`. `utils/speedCalculator.js` computes speed.

Derived collections and indexes are defined in `collections.js` (`machine_metrics`, `production_windows`, `production_events`, `production_runs`, each with a unique compound index). The polling position is stored in `intelligence_checkpoints`. The framework never writes to or indexes source collections.

Rules to keep:
- A counter interval with a missing value, a reset, or a data gap over 90 s has no derived count or speed.
- A flat valid interval is an observation, not a definitive stop reason. Reasons must come from stop records with an explicit overlap policy.

How to run it:
- The engine is **disabled by default**. `INTELLIGENCE_ENGINE_ENABLED=true` starts live polling only if the derived indexes already exist. On first activation it starts after the newest existing reading. Tuning: `INTELLIGENCE_POLL_BATCH_SIZE`, `INTELLIGENCE_POLL_INTERVAL_MS`.
- Schema: `node intelligence/prepareSchema.js` inspects indexes. Add `--apply` to create them. That also drops the old device/timestamp unique index once the new line-aware index exists.
- Backfill: `node intelligence/backfill.js B13 2025-12-01T00:00:00Z 2025-12-01T01:00:00Z` previews. Add `--apply` to write. Limits are 24 hours and 5,000 readings per run, repeat runs upsert, and live checkpoints are not moved. These commands use `MONGO_URI` and `MONGO_DB_NAME` and bypass the app connection helper, so point them at the intended database explicitly.
- Read-only tools: `counterAudit.js` and `downtimeReport.js` (reason summary from closed stop records).
- HTTP: `GET /api/intelligence/status` and read routes under `/api/intelligence/...`, authorized with `API_AUTH` or `API_AUTH_KEY`. `POST /api/intelligence/master/clear` exists as a separate master-key route.
- Tests sit beside each module (`*.test.js`); run `npm test`. I did not run them for this handoff.

Known gaps, stated in the README:
- Historical conversion of source orders and stop records is not done, so historical order performance and event-based downtime are incomplete.
- Existing routes still use their own device mapping. The engine is not yet wired into them.

## 6. Local environment and MongoDB MCP (added 11 Nov)

**MCP server.** `.mcp.json` defines a `mongodb` server (official `mongodb-mcp-server` 3.2.1, read-only, telemetry off, `mongodb://localhost`).
- Run through `npx`, 3.2.1 crashed at startup (`ERR_MODULE_NOT_FOUND` for `@modelcontextprotocol/server`) and the connection timed out after 30 s. It is now installed once in `~/.claude/mcp/mongodb-mcp-server` and `.mcp.json` runs it with `node` from there. The handshake answers in about 1 s, and the tools worked after a reconnect.
- **Open:** the committed `.mcp.json` (`d585f80f`) still has the old `npx` command. The `node` change is uncommitted, and its path is specific to this machine. Commit it or make it portable before anyone else uses the file.

**Local database** (`mongodb://localhost`, no auth; the `admin` URI in `.env` is rejected). MongoDB 8.0.28, database `keebus`, 49 collections. It is a sample copy, not live data:
- `kvalues_010` has 100,000 readings, the newest from 5 Dec 2025. `kvalues_016`, `001`, `002`, `005` and `015` are empty, so company 016 cannot be tested locally.
- `orders_010` has about 1.14 million documents, with `ref` stored as a string.
- The intelligence collections already hold output of earlier local backfills: `machine_metrics` 1,632, `production_windows` 591, `production_runs` 19, `production_events` 0, and 7 rows in `intelligence_checkpoints` (last processed 1 Dec 2025, updated 4 Sep 2026). `production_events` being empty matches the README: the stop-record stage is not converted yet.
- The `source: "kvalues__"` value in the checkpoints is a fixed label (`CHECKPOINT_SOURCE` in `intelligence/polling.js:7`), not a malformed collection name.
- `.env` in this repo still holds the rejected URI. I did not change it.

## 7. Suggested next steps

1. Confirm V4 `dbwriterAWS` connects to the live V3 `keebusAmazon.js` (`socket connected SSL keebus.pro`), then plan the socket.io client version for the day `server.js` replaces V3.
2. Run the Mongo `ref` type checks above and report results. This is the leading lead for the order-0 SAP tickets. Check the deployed code includes `b772f2b1`.
3. Look at `getDST()` and the DST cache, and ask SAP whether they expect offset 7200 in summer.
4. Rotate `API_AUTH`. Fix `ecosystem.config.js` paths and decide on the TLS model.
5. Decide when to enable the intelligence engine, starting with `prepareSchema.js` against a non-production database.
6. Commit the working `.mcp.json`, and decide whether the local `.env` should use `mongodb://localhost`.
