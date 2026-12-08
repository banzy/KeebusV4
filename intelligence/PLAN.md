# Keebus intelligence layer — plan

The next frontend and AI API work is specified in [AI_TEST_PAGE_PLAN.md](./AI_TEST_PAGE_PLAN.md) (2026-12-07). That phased plan adds production safeguards and preserves the existing deterministic question endpoint; it does not authorize deployment.

Reviewed 2026-12-03. Phase 1 is implemented. Production deployment and validation are not established by this local review; the earlier deployment statement below is historical.


## Current assessment and revised execution order (2026-12-03)

This assessment uses the current code and local MongoDB only. Collection existence is not proof of complete synchronization or production correctness.

### Evidence

- The active service uses `intelligence/facts`; the older timeline pipeline remains available through inspection routes but is not the active ingestion path.
- Local facts: 2,303 segments, 535 stops, 112 reports, 4 orders, zero stop codes. `intel_checkpoints` now exists with 8 documents.
- The newest local segment starts on 2025-12-05; sampled device checkpoints contain readings from 2026-12-03. This is not a coherent snapshot for validating current production. Determine whether facts were omitted by synchronization, not generated remotely, or intentionally copied from a different period. Do not infer the cause from local data alone.
- The Settings inspection UI uses `/api/intelligence/master/...`, which reads the old collections. New fact read endpoints exist, but the existing inspector does not present them.
- The door provides queue, breaker and kill-switch counters. Explicit per-device lag and synchronized-data freshness are still needed; `schemaReady` currently reflects door startup, not an independent schema audit.
- Failed queued order/stop tasks are removed before processing and are not durably retried. Reading checkpoints support catch-up, but they do not recover missed order/stop taps. This needs a bounded recovery design before claiming complete facts.

### A. Establish a trustworthy local dataset

1. Produce a read-only inventory: counts, time ranges, line coverage, checkpoint positions and required indexes for facts and relevant source collections.
2. Define the synchronization contract: which collections, a consistent cutoff, and preservation of string document IDs and updates to existing fact rows. An insert-only copy is insufficient for mutable segments, stops and orders.
3. Keep imported checkpoints as evidence; do not start a local processing engine with remote progress against older raw data. Use an isolated test database for replay.
4. Check a bounded common interval against raw readings, orders and stop reports. Test durations, overlaps, counter deltas, gaps, resets, order attribution and late reasons. Record discrepancies explicitly.

Acceptance: a known common interval has reproducible counts and durations, with missing coverage reported rather than silently interpreted as stopped time. No production writes or broad raw-history scans.

### B. Close reliability and inspection gaps

- Add per-device progress/freshness and meaningful schema diagnostics.
- Define bounded durable recovery for failed/dropped order and stop events, including restart behavior; retain the non-blocking production taps.
- Connect the app inspector to fact collections and show data period, coverage, errors and unexplained stops.
- Run a controlled full-server integration test with external notifications stubbed, then validate production operation separately. Remote deployment is not part of this local review.

Acceptance: repeated/recovered inputs do not duplicate facts, failed inputs remain recoverable, and an engineer can distinguish missing data from downtime.

### C. Build deterministic daily summaries first

- Start with one line and a UTC interval; choose the factory timezone and shift boundaries before adding shift summaries. Store UTC bounds and the presentation timezone explicitly.
- Derive output, running/stopped/gap/unknown durations, running speed, explained/unexplained stop duration and reason coverage from facts only.
- Clip crossing intervals correctly; avoid double-counting overlapping reasons. Expose incomplete periods and assumptions about allocating output across boundaries.
- Recompute affected periods when late reports or mutable facts change. Use deterministic keys and idempotent writes to an `intel_` summary collection; define its schema before creation.
- Defer plan-versus-actual and OEE until quantity units, planned production time and quality inputs are established. Defer learned speed baselines until representative product history exists.

Acceptance: reviewed daily summaries reconcile to the bounded facts, including gaps and late corrections.

### D. Add explanations backed by evidence

Build an evidence pack before calling a model: interval, line, metrics, comparisons, coverage and referenced facts. Separate observed facts from hypotheses; report insufficient evidence when reasons are unknown. Start with one question: “Why was this line slow during this interval?” Add model evaluation for numerical consistency and unsupported causal claims. Multiple agents are optional, not a prerequisite.

### Immediate next deliverable

A read-only local data-quality assessment for stage A. Implement summaries only after the selected interval is validated. The phases below retain the original design and historical results; this revised order governs new work.

### Phase A local validation findings

- The local raw sample covers 2025-12-01 through 2025-12-05; fact segments cover B12 and B13 from 2025-12-03 through 2025-12-05. The copied 2026-12-03 checkpoints are ahead of that raw sample and must not be used to resume processing against it.
- For B13, 2025-12-04 00:00–01:00 UTC, the older raw counter audit and facts agree on 1,098.659 running seconds and 1,495 units in running intervals. Their gap policies differ, so their total output figures are not directly comparable.
- The 15.212-second stopped-time difference is the interval from the final in-window reading at 00:59:44.788 to the hour boundary, covered by the fact segment using the subsequent reading at 01:00:04.813. Both readings have the same CN2 value. The raw audit only uses readings inside the window.
- An independent read-only union-of-overlaps check for all 535 local B12/B13 measured stops found zero discrepancies over 0.01 seconds against stored `explainedSec`. This verifies arithmetic against the local reports, not the completeness or correctness of the original reports.
- The five fact collections have their declared indexes. Stop codes are empty. No current production or other-line completeness conclusion is possible from this dataset.

Remaining gate: obtain a consistent raw/facts/reports snapshot for the same recent interval and lines, compare against the source, and verify late changes are synchronized. Keep that work read-only; do not copy checkpoint positions into an active local engine without an explicit recovery strategy.

### Recent synchronized sample (2026-12-04)

Local data now contains 5,968,952 raw readings and 126,440 fact segments, with recent facts covering 14 configured lines on 2026-12-03. B13 on that day at 18:55–19:00 UTC reconciles to 82.144 seconds running, 126 units and 217.856 seconds stopped; a separate 12:00–12:30 sample is entirely stopped in both. The comparison reuses the fact layer's interval classification and slot-splitting functions, so it checks persisted data against recomputation, not the correctness of those functions. Raw records were selected using a bounded ObjectId range, which does not guarantee inclusion of buffered or non-time-ordered IDs. Broader independent checks, source-report completeness and synchronization of later updates remain open.

In a read-only sample of the latest 150 source stop records, all 150 had matching fact reports; category, subcategory and message matched, while 58 SAP statuses differed. The route stores `created` on the source but its success fact tap omits that status; retry success and failure branches also lack a final status tap. This is a plausible code cause, not proof about remote deployment or synchronization. Fix and test all outcomes, then reconcile historical facts separately; a single local snapshot cannot verify synchronization of updates.

## Goal

Give engineers answers, not figures. "Why was B13 slow today?" should get the answer a group of experts would give after studying the data: what happened, when, how much it cost, the likely cause, and how sure we are.

The goal is natural spoken conversation about production issues, followed later by an MCP server for bots. Keep evidence and domain logic reusable independently of voice and MCP.

The SAP status propagation issue above is now fixed locally, with route tests for success, retry, failure and a failed source update. Existing facts still need separate reconciliation; deployment and synchronization are unverified.

Historical status repair has a bounded preview and an explicit apply mode in `intelligence/facts/reconcileStopStatuses.js`. Apply refuses to run without a suitable source index; it checks duplicate keys and only changes `pending` to `created`. Preview does not check for duplicates outside its selected batch. Source and fact updates are not transactional, so production reconciliation must account for concurrent source changes. The local source has no matching index; no production index or historical records have been changed.

## Approach

- The intelligence layer lives **inside the V4 server** (`server.js`): same process, same database, its own endpoints and `intel_` collections. V3 `keebusAmazon.js` is out of scope.
- It works **forward from the moment it is switched on**, on values as they arrive. It never scans the large source collections. History is not converted.
- Real-time work only builds clean facts. **Language models and agents run later, in batch**, once enough facts exist to answer a question.

## Rules for every phase

1. **Existing behaviour does not change.** Intelligence only adds. `dbwriterAWS.js` is not modified at all.
2. **One door.** Everything goes through `src/services/intelligenceService.js`.
3. **A tap can never fail or slow a request.** It runs after the production write has succeeded, is never awaited, and cannot throw into the handler.
4. **Intelligence writes only its own `intel_` collections.** It reads a source document only by `_id`, using the default index.
5. **One phase at a time**, each with a check. The way back is always the same: turn the flag off.

## Where each feed comes from

| Feed | Real-time source | Change needed in production code |
|---|---|---|
| Readings | `dbwriterAWS` already emits `refresh` on its upstream socket after every insert into `kvalues_<company>` (`dbwriterAWS.js:764-799`). The V4 socket server receives it (`src/sockets/index.js:47`) and accepts the v2 client (`allowEIO3: true`). On that event, the engine reads the collection's new documents by `_id` after its stored position, usually a few. | One added line in the `refresh` handler calling the service. `dbwriterAWS` untouched |
| Orders | Existing tap after the insert into `orders_<company>` (`orders.routes.js:123,238`) | None, already there |
| Stops | New tap right after the local stop write in `/SAP_crea_ticket`, before SAP is called. The existing taps only fired when SAP succeeded, so a stop that failed in SAP was never seen. Stops are not edited anywhere else | One added line in `sap.routes.js` |

The `refresh` payload for a normal reading carries no values (`event: 'COM'`), which is why the engine reads the documents by `_id` instead of using the payload.

`dbwriterAWS` opens its upstream socket with `reconnection: false`: after a server restart it stops sending `refresh` until it is restarted itself. So the timer is not only a safety net, it guarantees collection; the socket event lowers latency. It reads the same way, by `_id` after the stored position.

**Requirement:** `SOCKET_UPSTREAM_URL` on the `dbwriterAWS` host must point at the V4 server, not V3.

## What a stop means

A stop is any period when the line is not moving, planned or not. So:

- **The counters decide that a line stopped**, and for how long. A flat counter is a stop however long the interval. A counter reset is `UNKNOWN`.
- **A reporting gap with movement is its own state, `GAP`.** In most gaps over 90 s the counter still moved: the device misses reports while the line runs. Output in a gap is exact; how much of it was running is not, so speeds come only from `RUNNING` time.
- **Operator stop records explain why.** They are attached to the measured stop by time overlap.
- Measured stops with no record are kept and flagged as **unexplained**. Records that overlap each other are merged before attaching.

## Design

### Isolation inside the process

| Protection | What it does |
|---|---|
| Bounded queue | Taps push onto an in-memory queue and return. A full queue drops and counts; the checkpoint lets the reading feed catch up |
| Circuit breaker | After repeated consecutive errors the engine switches itself off and sends a Telegram alert (service already exists) |
| Runtime kill switch | The on/off flag is read from `kv_store` as well as the environment, so it can be turned off without a restart |
| Small work per event | One device, a few documents, `maxTimeMS` on every query |
| Health endpoint | `/api/intelligence/status` reports queue depth, drops, errors and lag per device |

### Collections (`intel_` prefix)

| Layer | Content | Built |
|---|---|---|
| 0. Reference | Lines and counters (today hard-coded in `deviceMetadata.js`), stop codes, shift calendar | Once, refreshed on change |
| 1. Facts | Line state intervals (running or stopped) with speed; measured stops with attached reasons; one row per order run with start, end, planned and produced in stated units | Real time, per event |
| 2. Summaries | Per line, per shift and per day: running time, stop time by reason, unexplained stops, output, speed profile per product. Normal speed per product learned as data builds up | Scheduled with `node-cron`, from layer 1 only |
| 3. Answers | Evidence packs from layers 0–2, explained by a language model or agents | Batch or on request, later |

All times are stored in UTC and converted only when presented. This removes the duplicated runs seen today.

The four existing derived collections are left in place until the `intel_` ones are proven, then dropped.

## Phases

### Phase 1 — Harden the door and build the facts (local)
- Queue, circuit breaker, kill switch and health figures in `intelligenceService.js`.
- The `refresh` hook, the order and stop taps feeding layer 1, and the fixes listed under "Defects to fix".
- **Check:** replaying the local readings in arrival order through the same code reproduces the B13 night of 4–5 Dec 2025; with the engine forced to fail, every existing route and socket still behaves normally.
- **Production impact:** none, the flag stays off.

#### Phase 1 result (2026-11-11, local)

Built in `intelligence/facts/` (see its README). Server changes: the service rewritten as the door, one line in the socket `refresh` handler, two taps in `sap.routes.js` (stop write, stop types), five read routes and a `facts` block in the status route.

- **Replay of B12 and B13, 4–5 Dec 2025:** 3,991 readings, 914 order snapshots and 112 stop reports in 2 s. Hourly B13 speed is about 95/min until 20:00 on 4 Dec and 61–72/min from 21:00 to 10:00 on 5 Dec; measured stops get the operator codes seen by hand (`IQ05`, `IL01`, `IL46`). Each order is one run; B13's order shows two `time_start` values exactly one hour apart, which is where the old duplicate runs came from.
- **Unit tests** (13 scripts pass): segments, reasons, order runs, exactly-once after a crash at two points, bounded queue, breaker, kill switch.
- **Live path on real MongoDB** (throwaway database, then dropped): only readings arriving after start are processed; reasons attach; the kill switch stops intake; with the database gone the breaker opens after the set failures and taps still return normally.
- **Not checked:** the full server running with the flag on (starting it locally would send the Telegram restart message), and production volumes.

### Phase 2 — Switch on in production
- Deploy with the flag off, confirm `SOCKET_UPSTREAM_URL`, then turn the flag on.
- **Check:** a week with no change in response times or socket behaviour, lag per device stays low, and facts match a recomputation of a few hours from raw data.
- **Way back:** flag off, no restart.

### Phase 3 — Summaries
- Layer 2 from the collected facts.
- **Check:** an engineer reviews a few days and agrees with the stop split, unexplained stops and speed profile.

### Phase 4 — Answers
- When enough data exists: evidence packs and explanations, starting with "why was line X slow on day Y", run in batch or on request.
- **Check:** an engineer judges the answers; unsupported claims are counted.

### Phase 5 — Give it to the engineers
- Decide the channel (a page in the app, or the existing Telegram bot) and widen the question types.

## Defects in the old engine, and how phase 1 handles them

| Old engine | Phase 1 |
|---|---|
| Runs duplicated one hour apart: `time_start` is not stable across snapshots | One run per line and order; every `time_start` value is kept |
| No reading linked to a run, `production_events` empty | Segments and stops carry the line's current order and its status |
| Gaps over 90 s treated as unknown (42% of the time on `110100005`) | Flat gaps are stops; gaps with movement are `GAP`, with exact output |
| Planned and produced quantities in different units on one row | Stored as reported, not compared, until the unit is confirmed |
| Overlapping stop records summed | Overlaps counted once |

The old engine and its four collections are untouched and no longer called.

## Settled after phase 1

- **Stop code meanings:** collected from `/SAP_tipos_inc` as the Stops page loads them (tap on the route, no extra SAP call) into `intel_stop_codes`, and attached to stop reasons.
- **High sample speeds:** caused by readings being stamped with server arrival time. Per-reading speeds were removed; speed is taken over segments.
- **One-hour `time_start` shifts:** the order route converts SAP local time with the cached DST flag (`q.time_start - (getDST() ? 7200 : 3600)`), the same flag suspected for SAP tickets.

## Still open

- Buffered readings stored by `dbwriterAWS` with an old `_id` (`BF`) are not seen. None exist in the local copy; check production.
- Confirm order units: `RCN` is counter units since the order start; `num_items` looks like boxes (`RCN` stays at 50–90% of `num_items × items_box` on 30 finished B12 orders). Needed for plan-versus-actual in phase 3.
