# Real-time fact layer

Phase 1 of `intelligence/PLAN.md`. It turns readings, order snapshots and operator stop reports into clean facts as they arrive, inside the V4 server, and writes only the `intel_*` collections.

## Switching it on and off

| Control | Effect |
|---|---|
| `INTELLIGENCE_ENGINE_ENABLED=true` | Master switch, read at start. Off by default; when off, every tap returns at once. |
| kv_store key `intelligence:enabled` = `"false"` | Stops the engine within 30 s, no restart. Any other value or no key resumes it. |
| `INTELLIGENCE_POLL_INTERVAL_MS` | Safety-net timer (default 10000). |
| `INTELLIGENCE_READ_BATCH` | Readings read per pass (default 200). |

`GET /api/intelligence/status` reports the engine under `facts`: queue depth, drops, failures, breaker state and engine counters.

## Where data comes from

| Feed | Trigger | Source read |
|---|---|---|
| Readings | `refresh` socket event from `dbwriterAWS` (`src/sockets/index.js`), plus the timer | `kvalues_<company>` documents after the stored `_id` position, oldest first |
| Orders | Tap after the insert in `orders.routes.js` | The record itself |
| Stops | Tap after the local stop write in `sap.routes.js`, before SAP is called | The record itself |

On first start the reading position is set to the newest document: collection starts from that moment. Nothing older is read.

`dbwriterAWS` opens its upstream socket with `reconnection: false`, so after a server restart it stops sending `refresh` until it is restarted itself. The timer covers that; the socket event only lowers latency.

## Collections

| Collection | One row per | Notes |
|---|---|---|
| `intel_segments` | Run of one state on one line, never crossing a 5-minute slot | States: `RUNNING`, `STOPPED`, `GAP`, `UNKNOWN`. Carries `units`, `durationSec`, `gapSec`, sample `maxSpeed`/`minSpeed`, current `orderRef` and `orderStatus` |
| `intel_stops` | Measured stop: continuous `STOPPED` time on a line | `kind` is `micro` (< 3 min) or `stop`; `reasons`, `primaryReason`, `explainedSec`, `coverage` come from overlapping reports |
| `intel_stop_reports` | Operator report, keyed by line, from, to | Category, code, message, SAP status |
| `intel_order_runs` | Line and order | Every `time_start` value seen, `statusHistory`, product, planned items as reported |
| `intel_checkpoints` | Source collection position and device's last reading | |

All times are UTC.

## Rules the code follows

- **A stop is measured, not reported.** A flat counter is `STOPPED` however long the interval. Reports only explain stops; a stop with no report has `coverage` 0.
- **Gaps are kept apart.** When the counter moved across a reporting gap longer than 90 s, the segment is `GAP`: output is exact, how much of it was running is not known. Speeds come from `RUNNING` only. On B13 at night these gaps are about 20 minutes per hour.
- **Overlapping reports count once** in `explainedSec`.
- **Exactly once.** Adding writes are conditional on the row's `lastRawId`, new rows are upserts on deterministic ids, and each line's newest segment is its high-water mark. Replaying readings after a crash changes nothing (tested).

## Not handled yet

- Buffered readings that `dbwriterAWS` stores with an old `_id` (the `BF` field) arrive behind the read position and are not seen. None exist in the local copy.
- Stop code meanings (`/SAP_tipos_inc` returns them by category) are not loaded yet; reasons are stored as codes.
- Lines and counters still come from `deviceMetadata.js`.
- The unit of `num_items` and `RCN` in orders is not confirmed, so they are stored as reported.

## Checking it

- `npm test` runs the unit tests, including crash replay and the breaker, with an in-memory database.
- `node intelligence/facts/replay.js --from <ISO> --to <ISO> --lines B12,B13 --reset` replays recorded data into the local `intel_*` collections. It refuses non-local databases and never moves live positions.
