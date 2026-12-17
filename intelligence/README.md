# Industrial intelligence pipeline

The source of truth for device telemetry is `kvalues_<company>` (currently
`kvalues_010`). The engine maps each device counter to a line in
`deviceMetadata.js`. A reading produces one `machine_metrics` row per enabled
line and updates that line's `production_windows` row. A matching
`production_runs` row links the metric to an order. Tablet stop records feed
`production_events`; these and the runs are separate stages.

## Local historical conversion

The engine is disabled by default. These commands use `MONGO_URI` and
`MONGO_DB_NAME` from the environment. Point them at the intended database
explicitly; the commands do not use the application connection helper.

1. Inspect required indexes with `node intelligence/prepareSchema.js`.
2. Apply derived collection indexes explicitly with
   `node intelligence/prepareSchema.js --apply`. This creates the line-aware
   metric index and drops the old device/timestamp unique index after the new
   index is in place. Source collections are never indexed or written by the
   intelligence framework.
3. Preview a bounded line and UTC time range with
   `node intelligence/backfill.js B13 2025-12-01T00:00:00Z 2025-12-01T01:00:00Z`.
4. Add `--apply` to write the derived metrics and windows. Each run is limited
   to 24 hours and 5,000 raw readings. Repeating the same range upserts the
   same rows. It does not move live polling checkpoints.

`INTELLIGENCE_ENGINE_ENABLED=true` starts live polling only when the required
derived indexes are present. Polling follows the built in source `_id` index
and writes its position only to `intelligence_checkpoints`. On first activation
it starts after the newest existing reading; historical data is handled only by
an explicit backfill. The source orders and stop records need their own bounded
historical conversion before historical order performance and event based
downtime can be treated as complete. The read-only `downtimeReport.js` gives a
reason summary from closed source stop records while that stage is pending.

An unknown counter interval (missing value, reset, or data gap over 90 seconds)
has no derived production count or speed. Flat valid counter intervals are
observations, not a definitive stop reason. Any reason attribution must come
from stop records and an explicit overlap policy.

## Production questions

The page also offers local cross-line comparisons and persistent operational
context. Context notes require a configured line, explicit start/end instants,
and up to 2,000 characters. The authenticated author and creation time are saved
in `intel_context`. Up to 20 overlapping notes appear with each investigation.
Notes are user-provided context and are excluded from external AI requests.
Notes can be edited or archived. Prior versions and their editors are retained.
Revision checks reject conflicting updates. Archived notes are excluded from new
investigations; previously displayed answers remain snapshots.

The analyst can select up to three additional line/period investigations when
interpreting a question. After examining the evidence it can request up to two
further checks, one per round. Each check uses the same bounded fact queries,
with a configured line and a period shifted zero to seven intervals earlier.
Repeated intervals are deduplicated. Supporting results are returned to the page.
The request deadline is 60 seconds. Provider failures or malformed analysis leave
the deterministic answer available, with an explicit unavailable-analysis notice.
AI prose is an interpretation and is not independently verified as factual.
Analysis must cite valid evidence identifiers. Invalid or absent source references
withhold the analysis while preserving the calculated answer. Sources are shown
with their line and interval in the UI. Reference validation establishes that the
evidence exists, not that every generated claim follows from it.

Run an explicit live check with
`node scripts/check-intelligence-live.js "How fast was B13 on 11 December 2026?" "And B12?"`.
This reads the configured database and calls the configured provider, respecting
the AI switch. It sends aggregated evidence and prints model responses and answers
to the terminal. It makes no database writes. Consecutive questions share context.

Questions about deterioration or usual performance can select three preceding
periods. Historical comparisons are calculated locally from distinct,
non-overlapping, equal-duration periods for the same line. At least three usable
samples are required per metric. Missing or overlapping coverage is excluded,
and production totals additionally require complete counts. The page shows the
median and percentage change. These comparisons do not control for products,
shifts, maintenance or working-day schedules and are not anomaly detection.

Order evidence groups only production segments that already carry an order
reference. It displays interval counts, running and stopped minutes, running
speed, and the latest stored product label. Missing and unassigned time remains
explicit. The page shows at most 20 orders and indicates truncation. These are
attributed interval totals, not complete order totals or plan-versus-actual results.

By default, the AI receives only order attribution coverage and the number of
orders. References, product metadata and individual order metrics stay local.
`INTELLIGENCE_AI_SHARE_ORDER_METADATA=true` additionally sends the displayed order
evidence to the configured provider. Enable this only after authorizing that data
sharing. It is currently disabled by default and has not been live-tested.

Authenticated users with role 0 can open **Production questions** in the navigation. The
page asks an AI provider to interpret a question, then computes evidence from
local `intel_segments` and `intel_stop_reports`. It sends aggregated metrics,
coverage, stop reason labels and selected stop intervals to the provider for
an optional analysis. Raw production records and operator messages are not sent.
The provider also receives the question,
selected line, timezone, previous question context, and line/date availability.
Supported questions cover output, running speed, downtime, reported reasons, and
comparisons over up to seven days. Reports overlapping a stop are reported
associations, not proof of root cause. Missing and overlapping data are flagged.

Set `INTELLIGENCE_AI_ENABLED=true`, `OPENAI_API_KEY`, and optionally
`INTELLIGENCE_AI_MODEL` (default `gpt-4.1-mini`). Alternatively set
`INTELLIGENCE_AI_PROVIDER=anthropic`, `ANTHROPIC_API_KEY`, and an appropriate
`INTELLIGENCE_AI_MODEL`. To allow switching providers in the page, set
`OPENAI_API_KEY` and `INTELLIGENCE_OPENAI_MODEL`, and/or `ANTHROPIC_API_KEY`
and `INTELLIGENCE_ANTHROPIC_MODEL` on the server. `INTELLIGENCE_AI_PROVIDER`
selects the default. Keys stay on the server. The selected provider applies to
the question and automatic highlight in the current page; restart the API after
changing environment settings. `INTELLIGENCE_AI_MODEL` remains a legacy fallback
for the default provider. `FACTORY_TIMEZONE` defaults to `Europe/Madrid` and must
be checked against the factory. The independent `kv_store` key
`intelligence:ai:enabled` can be set to `false` to stop new questions. The
local frontend points to the local API on port 3000; `VITE_API_URL` overrides it.
Restart the API after changing environment settings. The existing engine flag
is independent; the question page can read synchronized facts while ingestion
is disabled. Imported facts can contain historical errors and require separate
reconciliation; fixing the engine does not rewrite existing data.
