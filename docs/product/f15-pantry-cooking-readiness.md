# F15: Pantry cooking readiness

Date: 2026-05-07
Status: Selected for implementation tasking
Selector task: t_1bd106a8
Parent review: t_ecf0a289 approved F14 pantry cooking handoff at commit a202ed1.

## Selected narrow slice

Add a deterministic, read-only readiness summary for the current pantry cooking handoff: `pantry.cooking.readiness`, exposed through `GET /pantry/cookable/readiness[?limit=<n>&includeRisky=true]` and `fond pantry cookable ready [--limit <n>] [--include-risky]`.

The slice should answer: “is there a safe pantry handoff ready right now, or do I need to inspect pantry state first?” It composes the F14 handoff result into a smaller status/checklist packet without generating a recipe, naming a meal, creating groceries, starting a cooking session, mutating pantry state, or introducing health/life-data behavior.

## Product rationale

F9-F14 established a deterministic pantry-to-cooking bridge: candidates, explanations, seed selection, rationale, and a compact handoff packet. The next safest food wedge is not recipe generation yet; it is a fast readiness check Brendan can run before deciding whether to open the full handoff.

This improves the CLI habit loop: `fond pantry cookable ready` gives one compact yes/inspect/empty answer, while preserving F14 as the source of truth for the detailed packet. It is intentionally smaller than recipe generation, grocery generation, cooking sessions, pantry mutation, or provider/architecture work.

## Proposed behavior

Action name: `pantry.cooking.readiness`

Route: `GET /pantry/cookable/readiness[?limit=<n>&includeRisky=true]`

CLI: `fond pantry cookable ready [--limit <n>] [--include-risky]`

Default rules:

- Requires authenticated actor and household context before persistence/query work.
- Read-only: no writes, no idempotency key, no DB schema/migration, no new persistence model, and preferably no new database query beyond the existing F14/F12/F13 pantry contents seam.
- Composes the exact F14 `pantry.cooking.handoff` result for the same `limit` and `includeRisky` options. The readiness action must not reimplement or diverge from F14/F13/F12 seed, rationale, check-first, or packet semantics.
- Reuses F14 result classes: `ready`, `support_only`, `no_safe_candidates`, and `empty`.
- Adds a readiness-level classification only:
  - `ready_to_cook`: F14 result class is `ready` and at least one safe item exists.
  - `support_only_ready`: F14 result class is `support_only` and at least one safe item exists.
  - `inspect_first`: F14 result class is `no_safe_candidates`, or there are check-first items and no safe handoff anchor.
  - `empty`: F14 result class is `empty`.
- Produces a typed result with:
  - `readinessClass`: one of `ready_to_cook`, `support_only_ready`, `inspect_first`, or `empty`.
  - `handoffResultClass`: the exact F14 result class.
  - `safeCount`: count of F14 `safeToUse` items.
  - `checkFirstCount`: count of F14 `checkFirst` items.
  - `anchorName`: F14 packet/seed anchor name or `null`.
  - `companionNames`: F14 packet companion names in deterministic order.
  - `checkFirstNames`: F14 check-first names in deterministic order.
  - `summary`: one short deterministic CLI-ready sentence, e.g. `Ready: salmon with rice and carrots; check first: spinach. No recipe generated.`
  - `detailRoute`: `/pantry/cookable/handoff` so the user/CLI knows where the detailed F14 packet lives.
  - `sourceActionName`: `pantry.cooking.handoff`.
  - `provenance`: action, actor, household, correlation ids, and source action name.
- CLI output is compact and operational, e.g.:
  - `Readiness: ready`
  - `Safe handoff: salmon + rice, carrots`
  - `Check first: spinach`
  - `Detail: fond pantry cookable handoff --limit 3`
  - `No recipe generated.`
- The API/CLI must not emit named recipes, recipe instructions, meal plans, grocery suggestions, shopping lists, missing-ingredient suggestions, purchase guidance, calorie/nutrition claims, health advice, dietary/allergy guarantees, pantry mutations, or cooking-session state.

## BDD-style acceptance scenarios

Scenario 1: ready handoff produces ready-to-cook readiness
Given an authenticated actor with household context
And the household pantry contains active salmon expiring tomorrow, active rice with fresh status, and active carrots with fresh status
When the actor requests pantry cooking readiness
Then `readinessClass` is `ready_to_cook`
And `handoffResultClass` is the same `ready` class returned by F14 for the same inputs
And `safeCount` is 3
And `anchorName` is salmon
And `companionNames` are rice and carrots in F14 deterministic order
And `summary` says the pantry handoff is ready without naming a recipe or giving cooking instructions
And provenance is `pantry.cooking.readiness` with `sourceActionName` `pantry.cooking.handoff`.

Scenario 2: support-only handoff is ready but honest about no urgent cook-first item
Given an authenticated actor with household context
And the pantry has active rice and canned beans with fresh status but no use-soon items
When the actor requests pantry cooking readiness
Then `readinessClass` is `support_only_ready`
And `handoffResultClass` matches F14 `support_only`
And `summary` says there is safe pantry support but no urgent cook-first item
And the output does not present the support-only handoff as a recipe recommendation.

Scenario 3: no safe candidates requires inspection first
Given an authenticated actor with household context
And the pantry only contains expired milk and stale low-confidence spinach
When the actor requests pantry cooking readiness
Then `readinessClass` is `inspect_first`
And `handoffResultClass` matches F14 `no_safe_candidates`
And `safeCount` is 0
And `checkFirstNames` include milk and spinach with F14 deterministic ordering
And the CLI says to inspect pantry items first without suggesting groceries, shopping, recipes, or purchases.

Scenario 4: empty pantry stays empty without grocery suggestions
Given an authenticated actor with household context
And the household pantry has no active items
When the actor requests pantry cooking readiness
Then `readinessClass` is `empty`
And `handoffResultClass` matches F14 `empty`
And `safeCount` and `checkFirstCount` are 0
And the CLI says there are no active pantry items
And the result does not suggest adding groceries.

Scenario 5: readiness preserves F14 parity
Given any pantry fixture used by F14 handoff tests
When the actor requests both the F14 cooking handoff and F15 cooking readiness with the same options
Then F15 derives `handoffResultClass`, `safeCount`, `checkFirstCount`, `anchorName`, `companionNames`, and `checkFirstNames` only from the F14 result
And F15 does not change seed membership, rationale, packet fields, limit behavior, include-risky behavior, or check-first classification.

Scenario 6: limit semantics match F14
Given an authenticated actor with household context
And the pantry contains one use-soon item, five fresh supporting items, and two risky check-first items
When the actor requests pantry cooking readiness with `limit=3`
Then `safeCount` reflects the F14 anchor plus at most two companions
And all eligible check-first warnings still contribute to `checkFirstCount`
And `detailRoute` points to the F14 handoff route for the same option set.

Scenario 7: include-risky remains warning-only
Given an authenticated actor with household context
And the pantry contains unknown-freshness tahini and fresh rice
When the actor requests pantry cooking readiness with `includeRisky=true`
Then rice is the safe anchor inherited from F14
And tahini contributes only to `checkFirstNames`
And tahini is not counted as safe or presented as a companion.

Scenario 8: auth and household context fail closed before persistence
Given an anonymous actor or authenticated actor without selected household context
When the actor requests pantry cooking readiness
Then the action returns the existing typed auth/household problem code pattern
And the persistence/query seam is not called.

Scenario 9: route and CLI preserve API-first boundaries
Given the API route is registered at `/pantry/cookable/readiness`
When the user runs `fond pantry cookable ready --limit 3 --include-risky`
Then the CLI calls the API route over HTTP with `limit=3&includeRisky=true`
And the CLI does not import pantry/database business logic directly.

Scenario 10: readiness output is explicitly recipe-free, grocery-free, and health-free
Given any pantry fixture that produces readiness output
When the API and CLI render the readiness summary
Then the output contains no named recipes, recipe instructions, meal plans, grocery suggestions, shopping lists, missing-ingredient suggestions, purchase guidance, calorie/nutrition claims, dietary/allergy guarantees, health advice, pantry mutation language, or cooking-session state
And the output includes an explicit “No recipe generated” or equivalent recipe-free disclaimer.

## Non-goals

- No LLM recipe generation.
- No named recipes, recipe package, recipe schema, recipe persistence, recipe search, recipe feedback model, recipe quality scoring, meal plans, or recipe instructions.
- No grocery-list generation, shopping optimization, purchase flow, missing-ingredient shopping suggestions, store integration, purchase decisions, or grocery mutation.
- No cooking-session tracking, cook start/stop state, recipe selection confirmation, post-cook feedback, serving decrement, partial quantity math, or pantry mutation.
- No dietary/allergy validation gate, health/life-data work, nutrition/calorie claims, medical advice, dietary/allergy guarantees, accountability work, or private-health behavior.
- No DB schema changes, migrations, new persistence model, or new database query unless reuse is impossible and documented.
- No new architecture pattern, package taxonomy change, registry overhaul, sync model change, auth-provider change, production deployment, credential creation, external service use, destructive cleanup, or external publishing.

## Verification commands for implementer

Run from `/Users/clyde/dev/fond`.

Targeted RED/GREEN evidence expected:

- `bun test packages/pantry/tests/pantry-cooking-readiness.test.ts --timeout 30000`
- `bun test apps/api/src/routes/pantry-cooking-readiness-route.test.ts apps/cli/src/cli.test.ts --timeout 30000`
- `bun test packages/pantry/tests/pantry-cooking-handoff.test.ts packages/pantry/tests/pantry-seed-explain.test.ts packages/pantry/tests/pantry-cookable-seed.test.ts --timeout 30000`

Guardrails expected:

- `bun run enforce:no-db-mocks && bun run enforce:no-focused-tests`
- `./bin/nx run @repo/pantry:typecheck --skip-nx-cache`
- `./bin/nx run @repo/api:typecheck --skip-nx-cache`
- `./bin/nx run @repo/cli:typecheck --skip-nx-cache`

If the slice touches DB schema, migrations, or database query files despite the intended no-schema/no-new-query scope, also run:

- `bun run db:check`

Completion evidence must include:

- The failing test name/output from the RED step before implementation.
- The passing targeted commands after implementation.
- Confirmation that readiness composes F14 handoff and preserves F14/F13/F12 output membership for matching inputs.
- Confirmation that no production mutation/deploy, external service use, credential creation, DB schema change, recipe generation, named recipe/instructions, grocery generation/shopping suggestion, pantry mutation, health/life-data/accountability work, or cooking-session tracking occurred.
