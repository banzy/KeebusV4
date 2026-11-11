# Keebus intelligence layer — plan

Draft 4, 2026-11-11. Phase 1 is built on branch `intel/phase1-facts` and checked locally (see "Phase 1 result"). It is not deployed.

## Goal

Give engineers answers, not figures. "Why was B13 slow today?" should get the answer a group of experts would give after studying the data: what happened, when, how much it cost, the likely cause, and how sure we are.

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
