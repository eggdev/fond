# F17: Pantry cooking status card

Date: 2026-05-07
Status: Selected for implementation tasking
Selector task: t_1dbe7652
Parent review: t_b17e3741 approved F16 pantry cooking inspection checklist.

## Selected narrow slice

Add a deterministic, read-only pantry cooking status card: `pantry.cooking.status`, exposed through `GET /pantry/cookable/status[?limit=<n>&includeRisky=true]` and `fond pantry cookable status [--limit <n>] [--include-risky]`.

The slice should answer: “what is the current pantry-to-cooking state, what existing read-only detail should I look at next, and what is explicitly not being generated?” It composes the F16 inspection result, which already composes F15 readiness, F14 handoff, F13 explanation, and F12 seed, into one compact CLI/API status card without generating a recipe, naming a meal, creating groceries, starting a cooking session, mutating pantry state, or introducing health/life-data behavior.

## Product rationale

F15 gave a fast readiness answer and F16 made the inspect/check-first path operational. The next safest food wedge is not recipe generation yet; it is a stable status card that makes the pantry-to-cooking loop usable as one top-level command while preserving the deeper detail commands as source-of-truth surfaces.

This improves the CLI habit loop: `fond pantry cookable status` gives Brendan one readable state summary, safe handoff if any, inspection count if any, and exact read-only detail commands to run next. It stays inside the approved pantry/cooking bridge and avoids recipe, grocery, cooking-session, provider, sync, auth, schema, and architecture scope.

## Proposed behavior

Action name: `pantry.cooking.status`

Route: `GET /pantry/cookable/status[?limit=<n>&includeRisky=true]`

CLI: `fond pantry cookable status [--limit <n>] [--include-risky]`

Default rules:

- Requires authenticated actor and household context before persistence/query work.
- Read-only: no writes, no idempotency key, no DB schema/migration, no new persistence model, and preferably no new database query beyond the existing F16/F15 pantry contents seam.
- Composes the exact F16 `pantry.cooking.inspection` result for the same `limit` and `includeRisky` options. The status action must not reimplement or diverge from F16 inspection, F15 readiness, F14 handoff, F13 rationale, or F12 seed semantics.
- Reuses F16 inspection classes: `no_inspection_needed`, `inspection_recommended`, `inspection_required`, and `empty`.
- Adds a status-level classification only:
  - `ready`: F16 inspection class is `no_inspection_needed` and safeCount > 0.
  - `ready_with_inspection`: F16 inspection class is `inspection_recommended` and safeCount > 0.
  - `blocked_by_inspection`: F16 inspection class is `inspection_required`.
  - `empty`: F16 inspection class is `empty`.
- Produces a typed result with:
  - `statusClass`: one of `ready`, `ready_with_inspection`, `blocked_by_inspection`, or `empty`.
  - `inspectionClass`: the exact F16 inspection class.
  - `readinessClass`: the exact F16/F15 readiness class.
  - `handoffResultClass`: the exact F16/F15/F14 handoff result class.
  - `safeCount`: count copied from F16.
  - `inspectionCount`: count of F16 `inspectionItems` and equal to F16 `checkFirstCount`.
  - `safeHandoff`: `{ anchorName, companionNames }` copied from F16.
  - `inspectionPreview`: deterministic names copied from F16 `inspectionItems`, preserving position/order.
  - `statusLines`: short deterministic CLI-ready lines for status, safe handoff, inspection preview, and read-only next detail commands.
  - `nextReadOnlyRoutes`: route hints only, not actions to execute. Include `/pantry/cookable/readiness`, `/pantry/cookable/readiness/inspection`, and `/pantry/cookable/handoff` as appropriate for the status class.
  - `nextReadOnlyCommands`: CLI command hints only, not mutations. Include `fond pantry cookable ready`, `fond pantry cookable ready inspect`, and `fond pantry cookable handoff` as appropriate for the status class and provided options.
  - `summary`: one short deterministic CLI-ready sentence, e.g. `Ready with inspection: salmon with rice is available, but inspect spinach first. No recipe generated.`
  - `sourceActionName`: `pantry.cooking.inspection`.
  - `provenance`: action, actor, household, correlation ids, and source action name.
- Next-read-only hint rules:
  - `ready`: include handoff detail and readiness detail; no inspection command is required.
  - `ready_with_inspection`: include inspection detail first, then handoff detail.
  - `blocked_by_inspection`: include inspection detail; do not include handoff as ready-to-cook.
  - `empty`: include no grocery/add/purchase hint; at most include pantry list/readiness detail if existing CLI conventions make that useful.
- CLI output is compact and operational, e.g.:
  - `Status: ready with inspection`
  - `Safe handoff: salmon + rice`
  - `Inspect first: spinach`
  - `Next read-only detail: fond pantry cookable ready inspect --limit 3`
  - `No recipe generated.`
- The API/CLI must not emit named recipes, recipe instructions, meal plans, grocery suggestions, shopping lists, missing-ingredient suggestions, purchase guidance, calorie/nutrition claims, dietary/allergy guarantees, health advice, pantry mutations, or cooking-session state.

## BDD-style acceptance scenarios

Scenario 1: no-inspection safe handoff produces ready status
Given an authenticated actor with household context
And the household pantry contains active salmon expiring tomorrow, active rice with fresh status, and active carrots with fresh status
When the actor requests the pantry cooking status card
Then `statusClass` is `ready`
And `inspectionClass` is the same `no_inspection_needed` class returned by F16 for the same inputs
And `safeCount` is 3
And `inspectionCount` is 0
And `safeHandoff.anchorName` is salmon
And `safeHandoff.companionNames` are rice and carrots in F16 deterministic order
And `nextReadOnlyCommands` includes the handoff detail command but not an inspection-required command
And provenance is `pantry.cooking.status` with `sourceActionName` `pantry.cooking.inspection`.

Scenario 2: ready handoff with check-first warnings produces ready-with-inspection status
Given an authenticated actor with household context
And the household pantry contains active salmon expiring tomorrow, active rice with fresh status, and stale low-confidence spinach
When the actor requests the pantry cooking status card
Then `statusClass` is `ready_with_inspection`
And `inspectionClass` matches F16 `inspection_recommended`
And `safeHandoff.anchorName` is salmon
And `inspectionPreview` contains spinach in F16 deterministic order
And `nextReadOnlyCommands` lists the inspection detail command before the handoff detail command
And the output does not promote spinach into the safe handoff.

Scenario 3: inspect-first readiness produces blocked-by-inspection status
Given an authenticated actor with household context
And the pantry only contains expired milk and stale low-confidence spinach
When the actor requests the pantry cooking status card
Then `statusClass` is `blocked_by_inspection`
And `inspectionClass` matches F16 `inspection_required`
And `safeCount` is 0
And `inspectionPreview` contains milk and spinach in F16 deterministic order
And `nextReadOnlyCommands` includes the inspection detail command
And the output does not suggest groceries, shopping, recipes, purchases, or a ready handoff.

Scenario 4: support-only readiness with warnings is not framed as a recipe recommendation
Given an authenticated actor with household context
And the pantry has active rice and canned beans with fresh status plus unknown-freshness tahini included as risky
When the actor requests pantry cooking status with `includeRisky=true`
Then `statusClass` is `ready_with_inspection`
And `readinessClass` matches F15/F16 `support_only_ready`
And rice and canned beans remain the safe support handoff inherited from F16
And tahini appears only in `inspectionPreview`
And the summary says this is pantry support/status, not a recipe recommendation.

Scenario 5: empty pantry stays empty without grocery suggestions
Given an authenticated actor with household context
And the household pantry has no active items
When the actor requests the pantry cooking status card
Then `statusClass` is `empty`
And `inspectionClass` matches F16 `empty`
And `safeCount` and `inspectionCount` are 0
And `inspectionPreview` is empty
And `nextReadOnlyCommands` does not suggest adding groceries, shopping, purchases, or missing ingredients.

Scenario 6: status preserves F16 parity
Given any pantry fixture used by F16 inspection tests
When the actor requests both F16 cooking inspection and F17 cooking status with the same options
Then F17 derives `inspectionClass`, `readinessClass`, `handoffResultClass`, `safeCount`, `inspectionCount`, `safeHandoff.anchorName`, `safeHandoff.companionNames`, and `inspectionPreview` only from the F16 result
And F17 does not change seed membership, rationale, handoff packet fields, readiness classification, inspection classification, limit behavior, include-risky behavior, or check-first ordering.

Scenario 7: limit semantics match F16/F15/F14
Given an authenticated actor with household context
And the pantry contains one use-soon item, five fresh supporting items, and two risky check-first items
When the actor requests pantry cooking status with `limit=3`
Then `safeCount` reflects the F16 safe count for the same limit
And all eligible check-first warnings still contribute to `inspectionCount`
And the next-read-only command hints preserve the same `--limit 3` option.

Scenario 8: include-risky remains warning-only
Given an authenticated actor with household context
And the pantry contains unknown-freshness tahini and fresh rice
When the actor requests pantry cooking status with `includeRisky=true`
Then rice is the safe handoff anchor inherited from F16/F15/F14
And tahini contributes only to `inspectionPreview`
And tahini is not counted as safe or presented as a companion
And the next-read-only command hints preserve `--include-risky`.

Scenario 9: auth and household context fail closed before persistence
Given an anonymous actor or authenticated actor without selected household context
When the actor requests pantry cooking status
Then the action returns the existing typed auth/household problem code pattern
And the persistence/query seam is not called.

Scenario 10: route and CLI preserve API-first boundaries
Given the API route is registered at `/pantry/cookable/status`
When the user runs `fond pantry cookable status --limit 3 --include-risky`
Then the CLI calls the API route over HTTP with `limit=3&includeRisky=true`
And the CLI does not import pantry/database business logic directly.

Scenario 11: status output is explicitly recipe-free, grocery-free, mutation-free, and health-free
Given any pantry fixture that produces status output
When the API and CLI render the status card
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

- `bun test packages/pantry/tests/pantry-cooking-status.test.ts --timeout 30000`
- `bun test apps/api/src/routes/pantry-cooking-status-route.test.ts apps/cli/src/cli.test.ts --timeout 30000`
- `bun test packages/pantry/tests/pantry-cooking-inspection.test.ts packages/pantry/tests/pantry-cooking-readiness.test.ts packages/pantry/tests/pantry-cooking-handoff.test.ts --timeout 30000`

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
- Confirmation that status composes F16 inspection and preserves F16/F15/F14/F13/F12 output membership for matching inputs.
- Confirmation that no production mutation/deploy, external service use, credential creation, DB schema change, recipe generation, named recipe/instructions, grocery generation/shopping suggestion, pantry mutation, health/life-data/accountability work, or cooking-session tracking occurred.
