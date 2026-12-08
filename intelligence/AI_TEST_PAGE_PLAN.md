# AI production questions — phased implementation plan

Prepared 2026-12-07. Status: planning only; no runtime changes or deployment authorized by this document.

## Objective

Add an admin test page where a person asks production questions naturally. A server-side AI API interprets the question and explains evidence calculated by Keebus. Production numbers remain the responsibility of deterministic domain logic. The same application service should later support voice and MCP.

## Verified local baseline

- `src/routes/intelligence.routes.js` exposes `POST /api/intelligence/master/questions`, protected by `intelligenceMasterRequestAuthorized`.
- `intelligence/facts/questions.js` supports `production`, `downtime`, and `overview`, using `intel_segments`. It validates configured lines and timezone-qualified intervals of at most 24 hours, caps results at 5,000 segments, and applies a 3-second database query limit.
- Results include evidence and coverage limitations. Stop causes, planned/unplanned classification, and plan-versus-actual are not supported by this endpoint.
- The React frontend already uses lazy routes. Settings has an intelligence inspector, including maintenance operations; the new question page must not expose those operations.
- The ingestion engine has its own enable/disable controls. They are not an AI request kill switch.
- The working tree was clean before this documentation change. Local source does not establish what is deployed remotely or whether remote data is complete.

This plan governs the new page and AI path; `PLAN.md` retains the wider fact-engine history. Its older batch-only model wording is extended here to explicitly requested, bounded AI calls. No background AI work is introduced.

## Production constraints

1. Implement and validate locally first, using synchronized local facts or isolated fixtures. Do not start the full application until startup integrations and database targets have been checked for external side effects.
2. No changes to `dbwriterAWS.js`, ingestion taps, SAP behavior, sockets, order handling, or fact-engine scheduling for this feature. No raw `kvalues_*` scans, backfills, reconciliation, schema migrations, or new collections are needed for the initial version.
3. Keep the existing deterministic endpoint and its response contract intact. Add a separate AI endpoint and lazily loaded page. No framework upgrades or unrelated refactoring.
4. Add a separate server-enforced AI feature flag, default off, and a runtime kill switch independent of ingestion. When off, no provider call or new fact query may begin. Bound/cancel in-flight work where possible; disabling cannot undo already submitted provider requests.
5. Authenticate and authorize on the server before accessing facts or calling AI. Reuse the current master authorization initially. A hidden menu is not an authorization boundary.
6. API keys stay on the server, outside source control and browser bundles. Never ask users to paste provider keys into the test page.
7. AI cannot execute MongoDB queries, code, writes, or arbitrary URLs. Only allowlisted domain operations with server-validated parameters are available.
8. Apply request-size, question-length, per-user rate, global concurrency, token, tool-call, and total-duration limits. Reject excess work rather than accumulating an unbounded queue. Initial proposed limits: one fact operation, two provider calls, two concurrent AI requests, and a 30-second total deadline. Confirm provider compatibility before implementation.
9. No automatic retries initially. Provider errors return a clear unavailable state, optionally accompanied by already computed deterministic evidence explicitly labeled as such. Never present fallback text as an AI response.
10. Send only the minimum aggregated evidence needed. Exclude credentials, operator identities, and raw records; review any later inclusion of free-text stop reports. Treat questions and database text as untrusted content, not system instructions.

## Phase 1 — Evidence contract and local baseline

Inventory existing auth/session handling, frontend routing, test side effects, and configuration before implementation. Define a versioned answer contract: status, resolved line and UTC interval, presentation timezone, answer text, authoritative metrics, coverage warnings, evidence references, provider/model, usage and request ID. Include clarification and unavailable states.

Use the existing calculation logic unchanged. Establish a small fixed question set against known local intervals: output, downtime, overview, missing facts, overlapping data, partial boundaries, invalid line, and over-24-hour requests. Record expected numerical results independently of AI prose.

Gate: relevant existing tests pass safely; the evidence contract and exact local data intervals are documented. Confirm the factory timezone before supporting relative phrases such as “today” or “last shift.” Otherwise require explicit dates and timezone in the page.

## Phase 2 — Server-side AI orchestration

Add an application service reached through the intelligence service boundary, plus a separate authenticated AI route. Support OpenAI and Claude through server-side adapters, with provider and model configured on the server and credentials kept separate. The transport adapters exist locally but are not yet wired to any route; provider selection, authorization, kill switch and quotas remain to be implemented.

Flow: natural-language question and selected context → AI structured intent → strict server validation → existing deterministic fact calculation → AI explanation based only on returned evidence.

Initial intent vocabulary is limited to production, downtime, and overview. Unknown lines, ambiguous dates, unsupported comparisons, and missing context produce clarification or an explicit limitation. Never silently substitute a different question. A request to explain why a line stopped must disclose that cause evidence is not supported yet.

Display authoritative metrics separately from model prose. Require structured references to evidence fields; check numerical claims and reject unsupported values. Prompts alone cannot guarantee correctness. Explain gaps and uncertainty; do not infer causes, OEE, monetary losses, or planned downtime without supporting domain logic.

Gate: mock-provider tests prove authorization, default-off behavior, kill-switch operation, schema validation, bounded tool use, deadline cancellation, concurrency limits, provider failure handling, and resistance to attempts to access arbitrary data. No live provider calls in automated tests.

## Phase 3 — Frontend Intelligence Lab

Add a lazy-loaded admin page with a question box, line selection, explicit interval/timezone, and suggested questions. Reuse the app's authenticated session; no manual JWT copying. Read server capability state to show whether AI is enabled.

Show the natural-language answer, deterministic metrics, coverage warnings, resolved question context, and expandable evidence. Include loading/error/clarification states and prevent duplicate submissions. Label AI-unavailable responses clearly. Keep conversation history in page memory initially; every question is independent until follow-up context is designed and tested.

No polling, microphone, autonomous agents, or database maintenance buttons in the initial page. Keep provider metadata and debugging details in a compact diagnostic section.

Gate: local build and UI checks pass; existing dashboard, login, Settings, and navigation still work. Direct page and endpoint access by unauthorized users is denied. Disabling AI leaves the existing app and fact collection available.

## Phase 4 — End-to-end evaluation locally

Use the synchronized local database for bounded read-only checks. Run a small explicit live-provider test after server-side credentials and approved evidence scope are configured. Evaluate numerical agreement, clarification, missing-data honesty, unsupported causal claims, latency and usage.

Test failure paths: bad credentials, provider rate limit, malformed output, timeout, database timeout, repeated clicks, unauthorized session, and runtime disable during a request. Verify no database writes or ingestion changes. Compare existing test results with the baseline.

Gate: supported questions return correct evidence and acceptable explanations; unsupported questions do not invent answers; all failure cases stay within the new feature. Document known limitations and actual changed file paths.

## Phase 5 — Reviewed production rollout

Prepare the exact release diff, build artifact, configuration checklist, previous deployable artifact, and rollback commands before any production action. Establish the deployed revision and deployment method; do not assume copying source files updates the frontend bundle. Obtain explicit deployment authorization for that concrete release.

Deploy with AI disabled. Verify existing login, dashboard, sockets, ingestion lag, and request latency against the recorded baseline. Then enable only for the existing master account and make a few bounded requests for one known line/interval.

Monitor latency, memory/event-loop pressure, database query time, provider usage, timeouts, and ingestion lag. Define measurable stop thresholds from the production baseline before enablement. Disable immediately on regression; restore the previous artifact if disabling does not resolve it. A feature flag does not protect against every module-load or deployment error, so test disabled startup and retain artifact rollback.

Gate: controlled master-only use passes without measurable production regression. Broader access requires a separate authorization design and release decision. No production collection creation is required for this initial feature.

## Later phases

- Add stop-reason evidence with bounded queries and deterministic overlap handling before answering causal questions.
- Add shift/comparison tools only after timezone, boundaries, and quantity units are established.
- Add voice transcription and spoken answers over the same application service.
- Expose the validated read-only domain operations through MCP with separate bot authorization and limits.

## Immediate next implementation step

Phase 1 only: establish the evidence contract and local regression baseline. Proceed to each subsequent phase after its gate is met; production deployment remains separate from local implementation.
