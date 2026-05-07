# F9: Pantry cookable candidates

Date: 2026-05-07
Status: Selected for implementation tasking
Selector task: t_54421c16
Parent review: t_00ec3ef9 approved F8 consume/discard/auth-policy coverage at commit 2ed65b7.

## Selected narrow slice

Add a deterministic pantry-to-cooking bridge: `pantry.cookable.list`, exposed through `GET /pantry/cookable` and `fond pantry cookable`.

The slice should answer: “what pantry items are safe and useful to build tonight’s recipe around?” without generating recipes, creating grocery lists, or opening new architecture. It reuses existing pantry state, freshness signals, confidence/staleness semantics, auth/household context, API route patterns, and CLI formatting.

## Product rationale

F8 gave Fond explicit whole-item used/discarded semantics. The next useful wedge is not a full recipe generator; it is the smallest read-only bridge that turns pantry inventory into cooking input.

This helps the next recipe/cooking slices because they can consume a tested, deterministic candidate set rather than each recipe implementation re-learning “use soon beats fresh, expired is unsafe, low-confidence/stale needs confirmation.” It is also immediately useful from the CLI: Brendan can ask Fond what to cook around before recipe generation exists.

## Proposed behavior

Action name: `pantry.cookable.list`

Route: `GET /pantry/cookable`

CLI: `fond pantry cookable [--limit <n>] [--include-risky]`

Default rules:

- Include active pantry items only; consumed/discarded/removed items remain absent through the existing pantry projection.
- Primary candidates: active items with freshness `use_soon`, effective confidence >= 0.5, and not stale.
- Supporting candidates: active items with freshness `fresh`, effective confidence >= 0.5, and not stale.
- Risky candidates: active items that are expired, unknown-freshness, low-confidence, or stale.
- Default CLI/API response should prioritize safe candidates and surface risky items as warnings/check-first candidates, not silently mix them into primary cooking input.
- Ordering: `use_soon` first by nearest estimated expiration, then `fresh`, then stable unknown/staple only when `--include-risky` is used. Preserve deterministic tie-breaking by normalized name.
- No writes and no idempotency key required.

## BDD-style acceptance scenarios

Scenario 1: list cookable candidates prioritizes use-soon ingredients
Given an authenticated actor with household context
And the household pantry contains active salmon expiring tomorrow, active rice with no urgent freshness issue, active milk that is expired, and active spinach with low confidence
When the actor lists cookable pantry candidates
Then the result primary candidates include salmon before lower-urgency ingredients
And supporting candidates include rice
And risky/check-first candidates include milk with reason `expired` and spinach with reason `low_confidence`
And consumed, discarded, or removed items are not returned as candidates
And the action provenance is `pantry.cookable.list` with actor, household, and correlation ids.

Scenario 2: CLI renders cooking input without pretending to be recipe generation
Given the API returns primary salmon, supporting rice, and risky spinach
When the user runs `fond pantry cookable`
Then stdout contains a compact cooking-oriented summary such as `Cook first: salmon` and `Good support: rice`
And stdout contains a check-first warning for spinach
And stdout does not present a named recipe, instructions, calorie/nutrition claims, grocery list, or meal plan.

Scenario 3: risky candidates stay out of default cooking input
Given an authenticated actor with household context
And the only pantry items are expired milk and stale spinach
When the actor lists cookable pantry candidates without `includeRisky`
Then primary and supporting candidates are empty
And risky/check-first candidates explain why milk and spinach were excluded from safe cooking input
And the result class indicates `no_safe_candidates` or equivalent typed state.

Scenario 4: include-risky is explicit and traceable
Given an authenticated actor with household context
And the pantry contains unknown-freshness tahini and low-confidence parsley
When the actor lists cookable pantry candidates with `includeRisky=true`
Then the response includes those items in a separate risky candidate collection or clearly marked risk bucket
And each risky item includes machine-readable reasons such as `unknown_freshness`, `low_confidence`, or `stale`
And the CLI prints them under a check-first section, not as safe primary candidates.

Scenario 5: auth and household context fail closed before persistence
Given an anonymous actor or an authenticated actor without selected household context
When the actor lists cookable pantry candidates
Then the action returns the existing typed auth/household problem code pattern
And the persistence/query seam is not called.

Scenario 6: route and CLI preserve API-first boundaries
Given the API route is registered at `/pantry/cookable`
When the CLI command runs
Then the CLI calls the API route over HTTP
And the CLI does not import pantry/database business logic directly.

## Non-goals

- No LLM recipe generation.
- No new `recipe` package, recipe schema, recipe persistence, or recipe feedback model.
- No grocery-list generation or shopping optimization.
- No cooking-session tracking.
- No dietary/allergy validation gate; that belongs to the first actual recipe suggestion slice.
- No partial quantity math or serving decrement logic.
- No new architecture pattern, registry overhaul, sync model change, auth-provider change, or production deployment.
- No external data, USDA/FDA shelf-life ingestion, purchases, or publishing.

## Verification commands for implementer

Run from `/Users/clyde/dev/fond`.

Targeted RED/GREEN evidence expected:

- `bun test packages/pantry/tests/pantry-cookable-list.test.ts --timeout 30000`
- `bun test apps/api/src/routes/pantry-cookable-route.test.ts apps/cli/src/cli.test.ts --timeout 30000`
- `bun test packages/database/pantry.integration.test.ts --timeout 30000`

Guardrails expected:

- `bun run enforce:no-db-mocks && bun run enforce:no-focused-tests`
- `./bin/nx run @repo/pantry:typecheck --skip-nx-cache`
- `./bin/nx run @repo/api:typecheck --skip-nx-cache`
- `./bin/nx run @repo/cli:typecheck --skip-nx-cache`

If the slice touches DB queries/schema, also run:

- `bun run db:check`

Completion evidence must include:

- The failing test name/output from the RED step before implementation.
- The passing targeted commands after implementation.
- Confirmation that no production mutation/deploy occurred.
