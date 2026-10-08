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
