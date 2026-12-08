# AI question evidence contract — proposed v1

This is a design contract, not an implemented API. The existing deterministic endpoint remains unchanged.

## Request

Authenticated master user supplies a bounded natural-language question, a configured line, explicit start and end timestamps with timezone offsets, and a presentation timezone. The server validates all values; the existing calculation accepts at most 24 hours. Do not resolve relative dates until the factory timezone and shift boundaries are confirmed.

## Response envelope

| Field | Meaning |
| --- | --- |
| `version` | `1`, identifying this contract. |
| `requestId` | Server-generated correlation ID, without user secrets. |
| `status` | `answered`, `clarification`, `unsupported`, or `unavailable`. |
| `context` | Validated operation, line, UTC `from` and `to`, and presentation timezone; null when unresolved. |
| `answer` | Model explanation only for `answered`; otherwise null. |
| `evidence` | Server-calculated states, seconds, units, coverage and limitations, with stable field references; null when no calculation was made. |
| `warnings` | Explicit data-coverage, overlap, partial-boundary, or unsupported-reason warnings. |
| `clarification` | A question to the user when required; otherwise null. |
| `ai` | Server-configured provider and model, and usage when supplied; null if no provider call occurred. |

Metrics shown in the UI come directly from evidence, never extracted from model prose. Do not treat generated prose as authoritative merely because it cites a field. Numeric claims must be checked against validated evidence or omitted. When a provider fails, `unavailable` can include already-computed evidence, clearly labeled as deterministic; never label a fallback as an AI response. No raw records, secrets, or operator identities are sent to the model. The adapter must account for potentially sensitive free text.

## Local regression baseline

The fixed in-memory fixture for B13, 2026-12-03 00:00–00:05 UTC, contains 120 seconds running and 80 units, 120 seconds stopped, and a 60-second reporting gap with 10 units. Expected overview: 90 recorded units, with zero missing seconds. Downtime: 120 seconds. Gap units are known, but their timing inside the gap is not. A fixture containing only the running segment has 180 missing seconds; repeating it introduces 120 overlapping seconds. Starting the interval one minute into the running segment gives 60 running seconds but excludes its 80 units and sets `partialUnits`. Invalid lines, timestamps without timezone, over-24-hour intervals, and more than 5,000 results are rejected.

Overlap currently makes `unitsComplete` false, but state totals and units are still summed per segment. The isolated `facts/aiEvidence.js` adapter withholds all state totals on overlap and includes explicit coverage warnings. It is not connected to any route yet. Partial and missing coverage remain visible; existing units are only the recorded whole-segment subtotal, not a complete total.

The query uses a five-minute lookback for segments that start before the interval. The fact engine splits intervals at slot boundaries and its default slot is 300 seconds, so the lookback is sufficient for segments produced by that default configuration. `getFactConfig` permits an overridden slot length, and imported or historical data may not follow the invariant; confirm the producer configuration and stored data before assuming coverage. Stop causes are unavailable from this endpoint.

When a reading interval crosses slots, the engine allocates its counter delta proportionally between slots. Thus an individual slot's units can be an allocation rather than an observed exact count, particularly for long reporting gaps. An AI answer must not claim precise timing or exact per-slot output from these allocations.

Previously recorded local database observations and their limits are in `PLAN.md`; the fixture above is independent of database contents. Local code and fixture results do not establish remote deployment or production data correctness.

## Integration inventory

`intelligenceMasterRequestAuthorized` verifies the raw JWT in the `Authorization` header and checks master identity server-side. The existing Settings UI obtains `user.token` from its stored session. Frontend routes are lazy-loaded in `source/routes.js`. Server startup and live database connections are unnecessary for these fixture checks. The current question route test uses a stubbed database and an ephemeral loopback listener.
