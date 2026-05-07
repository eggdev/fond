# F18: Pantry cooking status explanation

Date: 2026-05-07
Status: Selected for implementation tasking
Selector task: t_1bfa6b71
Parent review: t_17755539 approved F17 pantry cooking status card.

## Selected narrow slice

Add a deterministic, read-only explanation surface for the current pantry cooking status card: `pantry.cooking.status.explain`, exposed through `GET /pantry/cookable/status/explain[?limit=<n>&includeRisky=true]` and `fond pantry cookable status why [--limit <n>] [--include-risky]`.

The slice should answer: “why did Fond classify the pantry cooking state this way, and why is this read-only next detail suggested?” It composes the F17 status result, which already composes F16 inspection, F15 readiness, F14 handoff, F13 explanation, and F12 seed, into a compact rationale packet without generating a recipe, naming a meal, creating groceries, starting a cooking session, mutating pantry state, or introducing health/life-data behavior.

## Product rationale

F17 made the pantry-to-cooking loop usable as one status card, but the next usability gap is trust: when the card says `ready_with_inspection` or `blocked_by_inspection`, Brendan needs a deterministic explanation of why that classification was chosen before deciding whether to inspect items or open the handoff. The smallest safe next step is not recipe generation; it is a transparent explanation layer over the status card.

This improves recipe-free readiness by making the status card self-explanatory while preserving F17 as the source-of-truth state surface and F16/F15/F14/F13/F12 as the underlying decision chain. It stays inside the approved pantry/cooking bridge and avoids recipe, grocery, cooking-session, provider, sync, auth, schema, and architecture scope.

## Proposed behavior

Action name: `pantry.cooking.status.explain`

Route: `GET /pantry/cookable/status/explain[?limit=<n>&includeRisky=true]`

CLI: `fond pantry cookable status why [--limit <n>] [--include-risky]`

Default rules:

- Requires authenticated actor and household context before persistence/query work.
- Read-only: no writes, no idempotency key, no DB schema/migration, no new persistence model, and preferably no new database query beyond the existing F17/F16 pantry contents seam.
- Composes the exact F17 `pantry.cooking.status` result for the same `limit` and `includeRisky` options. The explanation action must not reimplement or diverge from F17 status, F16 inspection, F15 readiness, F14 handoff, F13 rationale, or F12 seed semantics.
- Reuses F17 status classes: `ready`, `ready_with_inspection`, `blocked_by_inspection`, and `empty`.
- Produces a typed result with:
  - `statusClass`: exact F17 status class.
  - `inspectionClass`: exact F17/F16 inspection class.
  - `readinessClass`: exact F17/F16/F15 readiness class.
  - `handoffResultClass`: exact F17/F16/F15/F14 handoff result class.
  - `safeHandoff`: exact F17 safe handoff.
  - `inspectionPreview`: exact F17 inspection preview names in deterministic order.
  - `nextReadOnlyCommands`: exact F17 next read-only command hints in deterministic order.
  - `whyLines`: short deterministic CLI-ready rationale lines explaining the classification, safe handoff if present, inspection reason if present, and why each next command is read-only detail rather than a mutation.
  - `decisionFactors`: stable machine-readable factors, e.g. `safe_handoff_available`, `inspection_recommended`, `inspection_required`, `empty_pantry`, `support_only_status`, and `recipe_generation_deferred`.
  - `summary`: one short deterministic CLI-ready sentence, e.g. `Ready with inspection because salmon with rice is safe, but spinach needs pantry inspection first. No recipe generated.`
  - `statusRoute`: `/pantry/cookable/status`.
  - `sourceActionName`: `pantry.cooking.status`.
  - `provenance`: action, actor, household, correlation ids, and source action name.
- Classification explanation rules:
  - `ready`: explain that F17 found safe handoff items and F16 found no inspection requirement; next detail is handoff/readiness only.
  - `ready_with_inspection`: explain that F17 found a safe handoff and F16 found check-first items; inspection detail is suggested before the handoff detail.
  - `blocked_by_inspection`: explain that F16 requires inspection before cooking because no safe handoff is available; do not include handoff as a ready-to-cook next step.
  - `empty`: explain that no active pantry items are available; do not suggest groceries, shopping, adding items, or purchases.
  - `support_only_ready` readiness under `ready` or `ready_with_inspection`: explicitly say this is pantry support/status, not a recipe recommendation.
- CLI output is compact and operational, e.g.:
  - `Why status: ready with inspection`
  - `Safe handoff exists: salmon + rice`
  - `Inspection reason: spinach must be checked before cooking with it`
  - `Next read-only detail: fond pantry cookable ready inspect --limit 3`
  - `No recipe generated.`
- The API/CLI must not emit named recipes, recipe instructions, meal plans, grocery suggestions, shopping lists, missing-ingredient suggestions, purchase guidance, calorie/nutrition claims, dietary/allergy guarantees, health advice, pantry mutations, or cooking-session state.

## BDD-style acceptance scenarios

Scenario 1: ready status explains safe handoff without inspection
Given an authenticated actor with household context
And the household pantry contains active salmon expiring tomorrow, active rice with fresh status, and active carrots with fresh status
When the actor requests the pantry cooking status explanation
Then `statusClass` is the same `ready` class returned by F17 for the same inputs
And `inspectionClass`, `readinessClass`, `handoffResultClass`, `safeHandoff`, `inspectionPreview`, and `nextReadOnlyCommands` exactly match F17
And `decisionFactors` include `safe_handoff_available` and `recipe_generation_deferred`
And `decisionFactors` do not include `inspection_required`
And `whyLines` explain that F16 found no pantry inspection requirement
And provenance is `pantry.cooking.status.explain` with `sourceActionName` `pantry.cooking.status`.

Scenario 2: ready-with-inspection status explains both safe handoff and check-first items
Given an authenticated actor with household context
And the household pantry contains active salmon expiring tomorrow, active rice with fresh status, and stale low-confidence spinach
When the actor requests the pantry cooking status explanation
Then `statusClass` matches F17 `ready_with_inspection`
And `safeHandoff.anchorName` is salmon
And `inspectionPreview` contains spinach in F17 deterministic order
And `decisionFactors` include `safe_handoff_available` and `inspection_recommended`
And `whyLines` explain that inspection is recommended before using spinach
And `nextReadOnlyCommands` lists the inspection detail command before the handoff detail command.

Scenario 3: blocked-by-inspection status explains why no safe handoff is promoted
Given an authenticated actor with household context
And the pantry only contains expired milk and stale low-confidence spinach
When the actor requests the pantry cooking status explanation
Then `statusClass` matches F17 `blocked_by_inspection`
And `safeHandoff.anchorName` is null
And `inspectionPreview` contains milk and spinach in F17 deterministic order
And `decisionFactors` include `inspection_required` and `recipe_generation_deferred`
And `whyLines` explain that pantry inspection is required before cooking
And the output does not suggest groceries, shopping, recipes, purchases, or a ready handoff.

Scenario 4: support-only readiness is explained without recipe framing
Given an authenticated actor with household context
And the pantry has active rice and canned beans with fresh status plus unknown-freshness tahini included as risky
When the actor requests pantry cooking status explanation with `includeRisky=true`
Then `statusClass` matches F17 for the same inputs
And `readinessClass` matches F17/F15 `support_only_ready`
And rice and canned beans remain the safe support handoff inherited from F17
And tahini appears only in `inspectionPreview`
And `decisionFactors` include `support_only_status`
And the explanation says this is pantry support/status, not a recipe recommendation.

Scenario 5: empty pantry explanation stays empty without grocery suggestions
Given an authenticated actor with household context
And the household pantry has no active items
When the actor requests the pantry cooking status explanation
Then `statusClass` matches F17 `empty`
And `inspectionPreview` is empty
And `decisionFactors` include `empty_pantry` and `recipe_generation_deferred`
And `whyLines` explain that no active pantry items are available for the status card
And `nextReadOnlyCommands` does not suggest adding groceries, shopping, purchases, missing ingredients, or external services.

Scenario 6: explanation preserves F17 parity
Given any pantry fixture used by F17 status tests
When the actor requests both F17 cooking status and F18 cooking status explanation with the same options
Then F18 derives `statusClass`, `inspectionClass`, `readinessClass`, `handoffResultClass`, `safeHandoff`, `inspectionPreview`, and `nextReadOnlyCommands` only from the F17 result
And F18 does not change seed membership, rationale, handoff packet fields, readiness classification, inspection classification, status classification, limit behavior, include-risky behavior, or check-first ordering.

Scenario 7: limit semantics match F17/F16/F15/F14
Given an authenticated actor with household context
And the pantry contains one use-soon item, five fresh supporting items, and two risky check-first items
When the actor requests pantry cooking status explanation with `limit=3`
Then all copied status fields match F17 for the same limit
And all why-lines and next-read-only command hints preserve the same `--limit 3` option
And the explanation does not change which safe items or check-first items F17 selected.

Scenario 8: include-risky remains warning-only
Given an authenticated actor with household context
And the pantry contains unknown-freshness tahini and fresh rice
When the actor requests pantry cooking status explanation with `includeRisky=true`
Then rice remains the safe handoff inherited from F17
And tahini contributes only to `inspectionPreview` and inspection rationale
And tahini is not counted as safe, presented as a companion, or described as recipe input
And the next-read-only command hints preserve `--include-risky`.

Scenario 9: auth and household context fail closed before persistence
Given an anonymous actor or authenticated actor without selected household context
When the actor requests pantry cooking status explanation
Then the action returns the existing typed auth/household problem code pattern
And the persistence/query seam is not called.

Scenario 10: route and CLI preserve API-first boundaries
Given the API route is registered at `/pantry/cookable/status/explain`
When the user runs `fond pantry cookable status why --limit 3 --include-risky`
Then the CLI calls the API route over HTTP with `limit=3&includeRisky=true`
And the CLI does not import pantry/database business logic directly
And the CLI sends no idempotency key.

Scenario 11: explanation output is explicitly recipe-free, grocery-free, mutation-free, and health-free
Given any pantry fixture that produces status explanation output
When the API and CLI render the explanation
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

- `bun test packages/pantry/tests/pantry-cooking-status-explanation.test.ts --timeout 30000`
- `bun test apps/api/src/routes/pantry-cooking-status-explanation-route.test.ts apps/cli/src/cli.test.ts --timeout 30000`
- `bun test packages/pantry/tests/pantry-cooking-status.test.ts packages/pantry/tests/pantry-cooking-inspection.test.ts packages/pantry/tests/pantry-cooking-readiness.test.ts --timeout 30000`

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
- Confirmation that status explanation composes F17 status and preserves F17/F16/F15/F14/F13/F12 output membership for matching inputs.
- Confirmation that no production mutation/deploy, external service use, credential creation, DB schema change, recipe generation, named recipe/instructions, grocery generation/shopping suggestion, pantry mutation, health/life-data/accountability work, or cooking-session tracking occurred.
