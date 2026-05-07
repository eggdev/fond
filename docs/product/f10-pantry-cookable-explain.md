# F10: Pantry cookable explanation

Date: 2026-05-07
Status: Selected for implementation tasking
Selector task: t_8829c93d
Parent review: t_af25a402 approved F9 pantry cookable candidates at commit b8a4cc7.

## Selected narrow slice

Add a deterministic explanation surface for why one pantry item is, or is not, usable as cooking input: `pantry.cookable.explain`, exposed through `GET /pantry/cookable/explain?name=<text>` and `fond pantry cookable why <name>`.

This slice answers: “why did Fond tell me to cook around salmon but only check-first spinach?” It should reuse the F9 cookable classification rules and existing pantry/auth/household/API/CLI patterns. It must not generate recipes, name meals, create grocery lists, start cooking sessions, change schema, or introduce a recipe package.

## Product rationale

F9 made cookable candidates visible, but the next trust gap is explainability. Before Fond recommends recipes, Brendan needs confidence that pantry state is safe enough: expired, stale, unknown-freshness, and low-confidence items should have obvious reasons instead of feeling arbitrary.

This is smaller and safer than starting recipe generation. It hardens the pantry-to-cooking bridge by making the classification inspectable and testable, while preserving the CLI-first API boundary.

## Proposed behavior

Action name: `pantry.cookable.explain`

Route: `GET /pantry/cookable/explain?name=<text>`

CLI: `fond pantry cookable why <name>`

Default rules:

- Requires authenticated actor and household context before persistence/query work.
- Looks up active pantry items in the actor household using the existing pantry list/query seam; removed/consumed/discarded items are absent.
- Name matching should be deterministic and narrow: exact normalized-name match first; if multiple active items with the same normalized name exist, explain the highest-priority candidate using the F9 cookable ordering and include `matchedCount`.
- Reuse the F9 safe/risky semantics: `use_soon` is cook-first/safe, `fresh` is good-support/safe, `expired`, `unknown_freshness`, `low_confidence`, and `stale` are check-first/risky reasons.
- Return a typed result class: `safe_primary`, `safe_supporting`, `check_first`, or `not_found`.
- Response includes machine-readable reasons/signals plus a short deterministic human explanation string. The explanation must not contain recipe instructions, meal names, nutrition/calorie claims, grocery suggestions, or health advice.
- CLI renders one compact line, e.g. `salmon: cook first — use soon; confidence 0.92; expires 2026-05-08` or `spinach: check first — low confidence, stale`.
- No writes and no idempotency key required.

## BDD-style acceptance scenarios

Scenario 1: use-soon item explains as cook-first
Given an authenticated actor with household context
And the household pantry contains active salmon expiring tomorrow with confidence above the safe threshold
When the actor asks why salmon is cookable
Then the result class is `safe_primary`
And the explanation says salmon is a cook-first candidate because it is use-soon
And the response includes the freshness status, effective confidence, estimated expiration, and provenance `pantry.cookable.explain`.

Scenario 2: fresh supporting item explains as good support
Given an authenticated actor with household context
And the household pantry contains active rice with fresh status and confidence above the safe threshold
When the actor asks why rice is cookable
Then the result class is `safe_supporting`
And the explanation says rice is good support rather than the top cook-first driver.

Scenario 3: risky item explains check-first reasons
Given an authenticated actor with household context
And the household pantry contains active spinach that is stale and below the safe confidence threshold
When the actor asks why spinach is cookable
Then the result class is `check_first`
And the machine-readable reasons include `low_confidence` and `stale`
And the CLI prints spinach under check-first language, not as safe cooking input.

Scenario 4: unknown freshness is explained without silently promoting it
Given an authenticated actor with household context
And the household pantry contains tahini with unknown freshness and otherwise acceptable confidence
When the actor asks why tahini is cookable
Then the result class is `check_first`
And the reasons include `unknown_freshness`
And neither the API nor CLI presents tahini as a safe primary/supporting candidate.

Scenario 5: consumed/discarded/removed items are not found
Given an authenticated actor with household context
And salmon was previously consumed, discarded, or removed through existing pantry semantics
When the actor asks why salmon is cookable
Then the result class is `not_found`
And the explanation says no active pantry item named salmon was found.

Scenario 6: auth and household context fail closed before persistence
Given an anonymous actor or authenticated actor without selected household context
When the actor asks why an item is cookable
Then the action returns the existing typed auth/household problem code pattern
And the persistence/query seam is not called.

Scenario 7: route and CLI preserve API-first boundaries
Given the API route is registered at `/pantry/cookable/explain`
When the user runs `fond pantry cookable why spinach`
Then the CLI calls the API route over HTTP with the name query parameter
And the CLI does not import pantry/database business logic directly.

## Non-goals

- No LLM recipe generation.
- No named recipes, recipe package, recipe schema, recipe persistence, or recipe feedback model.
- No grocery-list generation, shopping optimization, or purchase flow.
- No cooking-session tracking.
- No dietary/allergy validation gate.
- No partial quantity math, serving decrement logic, or bulk consume/discard mutation.
- No DB schema changes or new persistence model.
- No new architecture pattern, registry overhaul, sync model change, auth-provider change, production deployment, or external publishing.
- No external data ingestion, USDA/FDA shelf-life expansion, health/life-data work, or nutrition claims.

## Verification commands for implementer

Run from `/Users/clyde/dev/fond`.

Targeted RED/GREEN evidence expected:

- `bun test packages/pantry/tests/pantry-cookable-explain.test.ts --timeout 30000`
- `bun test apps/api/src/routes/pantry-cookable-explain-route.test.ts apps/cli/src/cli.test.ts --timeout 30000`
- `bun test packages/pantry/tests/pantry-cookable-list.test.ts --timeout 30000`

Guardrails expected:

- `bun run enforce:no-db-mocks && bun run enforce:no-focused-tests`
- `./bin/nx run @repo/pantry:typecheck --skip-nx-cache`
- `./bin/nx run @repo/api:typecheck --skip-nx-cache`
- `./bin/nx run @repo/cli:typecheck --skip-nx-cache`

If the slice touches DB schema or database query files despite the intended no-schema/no-new-query scope, also run:

- `bun run db:check`

Completion evidence must include:

- The failing test name/output from the RED step before implementation.
- The passing targeted commands after implementation.
- Confirmation that no production mutation/deploy, external service use, DB schema change, recipe generation, grocery generation, or cooking-session tracking occurred.
