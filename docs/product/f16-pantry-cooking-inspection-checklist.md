# F16: Pantry cooking inspection checklist

Date: 2026-05-07
Status: Selected for implementation tasking
Selector task: t_558eec61
Parent review: t_78723abc approved F15 pantry cooking readiness.

## Selected narrow slice

Add a deterministic, read-only inspection checklist for the current pantry cooking readiness result: `pantry.cooking.inspection`, exposed through `GET /pantry/cookable/readiness/inspection[?limit=<n>&includeRisky=true]` and `fond pantry cookable ready inspect [--limit <n>] [--include-risky]`.

The slice should answer: “what pantry items do I need to inspect before I trust this cooking handoff, and what safe handoff is still available if any?” It composes F15 readiness, which already composes F14 handoff, into an actionable checklist without generating a recipe, naming a meal, creating groceries, starting a cooking session, mutating pantry state, or introducing health/life-data behavior.

## Product rationale

F15 gives a compact yes/inspect/empty readiness answer. The next smallest useful food-wedge increment is not recipe generation yet; it is making the `inspect_first` and “check first” path operational. If readiness says “check first: spinach,” Brendan still needs a deterministic list of what to inspect and why before he decides whether to cook manually or open the detailed handoff.

This improves the CLI habit loop with a safe bridge: `fond pantry cookable ready` gives the status, and `fond pantry cookable ready inspect` gives the checklist. It remains inside pantry/cooking readiness, preserves F14/F15 as source of truth, and avoids recipe, grocery, cooking-session, provider, sync, auth, schema, and architecture scope.

## Proposed behavior

Action name: `pantry.cooking.inspection`

Route: `GET /pantry/cookable/readiness/inspection[?limit=<n>&includeRisky=true]`

CLI: `fond pantry cookable ready inspect [--limit <n>] [--include-risky]`

Default rules:

- Requires authenticated actor and household context before persistence/query work.
- Read-only: no writes, no idempotency key, no DB schema/migration, no new persistence model, and preferably no new database query beyond the existing F15/F14 pantry contents seam.
- Composes the exact F15 `pantry.cooking.readiness` result for the same `limit` and `includeRisky` options. The inspection action must not reimplement or diverge from F15 readiness, F14 handoff, F13 rationale, or F12 seed semantics.
- Reuses F15 readiness classes: `ready_to_cook`, `support_only_ready`, `inspect_first`, and `empty`.
- Produces a typed result with:
  - `inspectionClass`: one of `no_inspection_needed`, `inspection_recommended`, `inspection_required`, or `empty`.
  - `readinessClass`: the exact F15 readiness class.
  - `handoffResultClass`: the exact F15/F14 handoff result class.
  - `safeCount`: count from F15.
  - `checkFirstCount`: count from F15.
  - `safeHandoff`: `{ anchorName, companionNames }` copied from F15.
  - `inspectionItems`: one entry per F15 `checkFirstNames` item, in F14/F15 deterministic order. Each entry includes `name`, `position`, and a deterministic `instruction` such as `Inspect pantry evidence before cooking with this item.`
  - `checklist`: short deterministic CLI-ready lines, one per inspection item, with no cooking instructions or grocery suggestions.
  - `summary`: one short deterministic CLI-ready sentence, e.g. `Inspect 2 pantry items before cooking: spinach and milk. Safe handoff still available: salmon with rice. No recipe generated.`
  - `readinessRoute`: `/pantry/cookable/readiness`.
  - `detailRoute`: `/pantry/cookable/handoff`.
  - `sourceActionName`: `pantry.cooking.readiness`.
  - `provenance`: action, actor, household, correlation ids, and source action name.
- Classification rules:
  - `empty`: F15 readiness class is `empty`.
  - `inspection_required`: F15 readiness class is `inspect_first` and `checkFirstCount > 0` or `safeCount === 0`.
  - `inspection_recommended`: F15 readiness class is `ready_to_cook` or `support_only_ready` and `checkFirstCount > 0`.
  - `no_inspection_needed`: F15 readiness class is `ready_to_cook` or `support_only_ready` and `checkFirstCount === 0`.
- CLI output is compact and operational, e.g.:
  - `Inspection: recommended`
  - `Safe handoff: salmon + rice, carrots`
  - `Check first:`
  - `1. spinach — inspect pantry evidence before cooking with this item`
  - `2. milk — inspect pantry evidence before cooking with this item`
  - `Detail: fond pantry cookable handoff --limit 3`
  - `No recipe generated.`
- The API/CLI must not emit named recipes, recipe instructions, meal plans, grocery suggestions, shopping lists, missing-ingredient suggestions, purchase guidance, calorie/nutrition claims, dietary/allergy guarantees, health advice, pantry mutations, or cooking-session state.

## BDD-style acceptance scenarios

Scenario 1: ready handoff with no check-first items needs no inspection
Given an authenticated actor with household context
And the household pantry contains active salmon expiring tomorrow, active rice with fresh status, and active carrots with fresh status
When the actor requests the pantry cooking inspection checklist
Then `inspectionClass` is `no_inspection_needed`
And `readinessClass` is the same `ready_to_cook` class returned by F15 for the same inputs
And `safeCount` is 3
And `checkFirstCount` is 0
And `safeHandoff.anchorName` is salmon
And `safeHandoff.companionNames` are rice and carrots in F15 deterministic order
And `inspectionItems` and `checklist` are empty
And `summary` says no pantry inspection is needed before the safe handoff
And provenance is `pantry.cooking.inspection` with `sourceActionName` `pantry.cooking.readiness`.

Scenario 2: ready handoff with check-first warnings recommends inspection
Given an authenticated actor with household context
And the household pantry contains active salmon expiring tomorrow, active rice with fresh status, and stale low-confidence spinach
When the actor requests the pantry cooking inspection checklist
Then `inspectionClass` is `inspection_recommended`
And `readinessClass` matches F15 `ready_to_cook`
And `safeHandoff.anchorName` is salmon
And `inspectionItems` contains spinach in F15 deterministic order
And the checklist tells the user to inspect pantry evidence before cooking with spinach
And the output does not promote spinach into the safe handoff.

Scenario 3: inspect-first readiness requires inspection
Given an authenticated actor with household context
And the pantry only contains expired milk and stale low-confidence spinach
When the actor requests the pantry cooking inspection checklist
Then `inspectionClass` is `inspection_required`
And `readinessClass` matches F15 `inspect_first`
And `safeCount` is 0
And `inspectionItems` contains milk and spinach in F15 deterministic order
And the CLI says inspection is required before cooking
And the output does not suggest groceries, shopping, recipes, or purchases.

Scenario 4: support-only readiness with warnings recommends inspection without recipe framing
Given an authenticated actor with household context
And the pantry has active rice and canned beans with fresh status plus unknown-freshness tahini included as risky
When the actor requests pantry cooking inspection with `includeRisky=true`
Then `inspectionClass` is `inspection_recommended`
And `readinessClass` matches F15 `support_only_ready`
And rice and canned beans remain the safe support handoff inherited from F15
And tahini appears only in `inspectionItems`
And the output does not present the support-only handoff as a recipe recommendation.

Scenario 5: empty pantry stays empty without grocery suggestions
Given an authenticated actor with household context
And the household pantry has no active items
When the actor requests the pantry cooking inspection checklist
Then `inspectionClass` is `empty`
And `readinessClass` matches F15 `empty`
And `safeCount` and `checkFirstCount` are 0
And `inspectionItems` and `checklist` are empty
And the CLI says there are no active pantry items to inspect
And the result does not suggest adding groceries.

Scenario 6: inspection preserves F15 parity
Given any pantry fixture used by F15 readiness tests
When the actor requests both F15 cooking readiness and F16 cooking inspection with the same options
Then F16 derives `readinessClass`, `handoffResultClass`, `safeCount`, `checkFirstCount`, `safeHandoff.anchorName`, `safeHandoff.companionNames`, and `inspectionItems.name` only from the F15 result
And F16 does not change seed membership, rationale, handoff packet fields, limit behavior, include-risky behavior, or check-first classification.

Scenario 7: limit semantics match F15/F14
Given an authenticated actor with household context
And the pantry contains one use-soon item, five fresh supporting items, and two risky check-first items
When the actor requests pantry cooking inspection with `limit=3`
Then `safeCount` reflects the F15 safe count for the same limit
And all eligible check-first warnings still contribute to `inspectionItems`
And `detailRoute` points to the F14 handoff route for the same option set.

Scenario 8: include-risky remains warning-only
Given an authenticated actor with household context
And the pantry contains unknown-freshness tahini and fresh rice
When the actor requests pantry cooking inspection with `includeRisky=true`
Then rice is the safe handoff anchor inherited from F15/F14
And tahini contributes only to `inspectionItems`
And tahini is not counted as safe or presented as a companion.

Scenario 9: auth and household context fail closed before persistence
Given an anonymous actor or authenticated actor without selected household context
When the actor requests pantry cooking inspection
Then the action returns the existing typed auth/household problem code pattern
And the persistence/query seam is not called.

Scenario 10: route and CLI preserve API-first boundaries
Given the API route is registered at `/pantry/cookable/readiness/inspection`
When the user runs `fond pantry cookable ready inspect --limit 3 --include-risky`
Then the CLI calls the API route over HTTP with `limit=3&includeRisky=true`
And the CLI does not import pantry/database business logic directly.

Scenario 11: inspection output is explicitly recipe-free, grocery-free, mutation-free, and health-free
Given any pantry fixture that produces inspection output
When the API and CLI render the inspection checklist
Then the output contains no named recipes, recipe instructions, meal plans, grocery suggestions, shopping lists, missing-ingredient suggestions, purchase guidance, calorie/nutrition claims, dietary/allergy guarantees, health advice, pantry mutation language, or cooking-session state
And the output includes an explicit “No recipe generated” or equivalent recipe-free disclaimer.

## Non-goals

- No LLM recipe generation.
- No named recipes, recipe package, recipe schema, recipe persistence, recipe search, recipe feedback model, recipe quality scoring, meal plans, or recipe instructions.
- No grocery-list generation, shopping optimization, purchase flow, missing-ingredient shopping suggestions, store integration, purchase decisions, or grocery mutation.
- No cooking-session tracking, cook start/stop state, recipe selection confirmation, post-cook feedback, serving decrement, partial quantity math, or pantry mutation.
- No pantry check-in confirmation flow, freshness correction, item update, consume/discard action, or any other write/mutation.
- No dietary/allergy validation gate, health/life-data work, nutrition/calorie claims, medical advice, dietary/allergy guarantees, accountability work, or private-health behavior.
- No DB schema changes, migrations, new persistence model, or new database query unless reuse is impossible and documented.
- No new architecture pattern, package taxonomy change, registry overhaul, sync model change, auth-provider change, production deployment, credential creation, external service use, destructive cleanup, or external publishing.

## Verification commands for implementer

Run from `/Users/clyde/dev/fond`.

Targeted RED/GREEN evidence expected:

- `bun test packages/pantry/tests/pantry-cooking-inspection.test.ts --timeout 30000`
- `bun test apps/api/src/routes/pantry-cooking-inspection-route.test.ts apps/cli/src/cli.test.ts --timeout 30000`
- `bun test packages/pantry/tests/pantry-cooking-readiness.test.ts packages/pantry/tests/pantry-cooking-handoff.test.ts packages/pantry/tests/pantry-seed-explain.test.ts --timeout 30000`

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
- Confirmation that inspection composes F15 readiness and preserves F15/F14/F13/F12 output membership for matching inputs.
- Confirmation that no production mutation/deploy, external service use, credential creation, DB schema change, recipe generation, named recipe/instructions, grocery generation/shopping suggestion, pantry mutation, health/life-data/accountability work, or cooking-session tracking occurred.
