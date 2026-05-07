# F20: Pantry cooking guide card

Date: 2026-05-07
Status: Selected for implementation tasking
Selector task: t_e9039417
Parent review: t_69880cf9 approved F19 pantry cooking next read-only step.

## Selected narrow slice

Add a deterministic, read-only guide card over the current pantry cooking next-step result: `pantry.cooking.guide`, exposed through `GET /pantry/cookable/status/guide[?limit=<n>&includeRisky=true]` and `fond pantry cookable status guide [--limit <n>] [--include-risky]`.

The slice should answer: “show me one compact, terminal-ready pantry cooking guide card: current status, why it is safe/read-only, the single next command, and the other existing read-only detail commands.” It composes F19 `pantry.cooking.next`, which already composes F18 status explanation, F17 status, F16 inspection, F15 readiness, F14 handoff, F13 explanation, and F12 seed. It must not generate a recipe, name a meal, create groceries, start a cooking session, mutate pantry state, introduce health/life-data behavior, or create a new decision engine.

## Product rationale

F19 chose the single safest read-only command, but the daily CLI entry point is still too terse for a habit-forming “what now?” moment: Brendan can get the next command, but the surrounding status, rationale, deferrals, and alternate read-only details live across several commands. The smallest safe next food wedge is a guide card that packages the already-approved F19/F18 output into one read-only response.

This improves CLI usability without crossing the product boundary into recipes, grocery suggestions, pantry mutation, cooking sessions, provider work, schema changes, sync, auth changes, or architecture changes. It is intentionally a composition/rendering layer over F19, not a new classifier. Future recipe/cooking slices can consume the guide only after explicit approval; F20 itself stays recipe-free.

## Proposed behavior

Action name: `pantry.cooking.guide`

Route: `GET /pantry/cookable/status/guide[?limit=<n>&includeRisky=true]`

CLI: `fond pantry cookable status guide [--limit <n>] [--include-risky]`

Default rules:

- Requires authenticated actor and household context before persistence/query work.
- Read-only: no writes, no idempotency key, no DB schema/migration, no new persistence model, and preferably no new database query beyond the existing F19/F18/F17 pantry contents seam.
- Composes the exact F19 `pantry.cooking.next` result for the same `limit` and `includeRisky` options. The guide action must not reimplement or diverge from F19 next-step selection, F18 explanation, F17 status, F16 inspection, F15 readiness, F14 handoff, F13 rationale, or F12 seed semantics.
- Produces a typed result with:
  - `statusClass`: exact F19 status class.
  - `inspectionClass`: exact F19 inspection class.
  - `readinessClass`: exact F19 readiness class.
  - `safeHandoff`: exact F19 safe handoff.
  - `inspectionPreview`: exact F19 inspection preview names in deterministic order.
  - `nextStepClass`: exact F19 next step class.
  - `nextCommand`: exact F19 next command, or `null` when F19 has none.
  - `nextRoute`: exact F19 next route, or `null` when F19 has none.
  - `availableReadOnlyCommands`: exact F19 available read-only commands in deterministic order.
  - `guideLines`: compact deterministic CLI-ready lines that include status, safe handoff if present, inspection preview if present, selected next command if present, and recipe-free/pantry-mutation-free disclaimer.
  - `guideSections`: stable machine-readable sections: `status`, `safe_handoff`, `inspection`, `next_step`, `available_read_only_details`, and `deferrals`. Sections may have empty `lines`, but section order must remain stable.
  - `deferredBecause`: exact F19 deferrals plus `guide_only_deferred`.
  - `sourceActionName`: `pantry.cooking.next`.
  - `nextRouteSource`: `/pantry/cookable/status/next`.
  - `statusRoute`: `/pantry/cookable/status`.
  - `explanationRoute`: `/pantry/cookable/status/explain`.
  - `provenance`: action, actor, household, correlation ids, and source action name.
- Guide line rules:
  - Always start with `Pantry cooking status: <statusClass>`.
  - For `ready`, include the safe handoff summary and the F19 handoff next command.
  - For `ready_with_inspection`, include the safe handoff summary, inspection preview, and the F19 inspection-first command.
  - For `blocked_by_inspection`, include inspection preview and the F19 inspection-first command; do not include a ready-to-cook handoff line.
  - For `empty`, include no next command and state that no active pantry items are available for read-only cooking guidance.
  - Always include a line equivalent to `No recipe generated; no groceries suggested; no pantry mutation queued.`
  - If `readinessClass` is `support_only_ready`, explicitly say this is pantry support/status, not a recipe recommendation.
- CLI output is compact and operational, e.g.:
  - `Pantry cooking status: ready_with_inspection`
  - `Safe handoff: salmon + rice`
  - `Inspect first: spinach`
  - `Next read-only step: fond pantry cookable ready inspect --limit 3`
  - `Available read-only details: fond pantry cookable ready inspect --limit 3; fond pantry cookable handoff --limit 3`
  - `No recipe generated; no groceries suggested; no pantry mutation queued.`
- The API/CLI must not emit named recipes, recipe instructions, meal plans, grocery suggestions, shopping lists, missing-ingredient suggestions, purchase guidance, calorie/nutrition claims, dietary/allergy guarantees, health advice, pantry mutations, or cooking-session state.

## BDD-style acceptance scenarios

Scenario 1: ready status renders a guide with handoff next step
Given an authenticated actor with household context
And the household pantry contains active salmon expiring tomorrow, active rice with fresh status, and active carrots with fresh status
When the actor requests the pantry cooking guide card
Then `statusClass`, `inspectionClass`, `readinessClass`, `safeHandoff`, `inspectionPreview`, `nextStepClass`, `nextCommand`, `nextRoute`, and `availableReadOnlyCommands` match F19 for the same inputs
And `guideLines` start with `Pantry cooking status: ready`
And `guideLines` include a safe handoff summary using the F19 safe handoff
And `guideLines` include the F19 handoff command as the next read-only step
And provenance is `pantry.cooking.guide` with `sourceActionName` `pantry.cooking.next`.

Scenario 2: ready-with-inspection guide preserves inspect-first ordering
Given an authenticated actor with household context
And the household pantry contains active salmon expiring tomorrow, active rice with fresh status, and stale low-confidence spinach
When the actor requests the pantry cooking guide card
Then copied F19 fields match exactly for the same inputs
And `guideLines` include the safe handoff summary
And `guideLines` include spinach in an inspect-first line
And `nextCommand` is the F19 inspection detail command, not the handoff command
And `guideSections` list `inspection` before `next_step` before `available_read_only_details`.

Scenario 3: blocked-by-inspection guide does not promote a ready handoff
Given an authenticated actor with household context
And the pantry only contains expired milk and stale low-confidence spinach
When the actor requests the pantry cooking guide card
Then `statusClass` matches F19/F18/F17 `blocked_by_inspection`
And `safeHandoff.anchorName` is null
And `guideLines` include milk and spinach in deterministic F19 inspection preview order
And `guideLines` include the F19 inspection command as the next read-only step
And the output does not suggest groceries, shopping, recipes, purchases, or a ready handoff.

Scenario 4: support-only readiness stays explicitly non-recipe
Given an authenticated actor with household context
And the pantry has active rice and canned beans with fresh status plus unknown-freshness tahini included as risky
When the actor requests pantry cooking guide card with `includeRisky=true`
Then copied F19 fields match exactly for the same inputs
And `guideLines` say this is pantry support/status, not a recipe recommendation
And tahini appears only in inspection/check-first context
And tahini is not counted as safe, presented as a companion, or described as recipe input.

Scenario 5: empty pantry guide stops without grocery suggestions
Given an authenticated actor with household context
And the household pantry has no active items
When the actor requests the pantry cooking guide card
Then `statusClass` matches F19/F18/F17 `empty`
And `nextStepClass` is `no_read_only_step`
And `nextCommand` and `nextRoute` are null
And `guideLines` explain that no active pantry items are available for read-only cooking guidance
And the output does not suggest adding groceries, shopping, purchases, missing ingredients, or external services.

Scenario 6: guide output preserves F19 parity
Given any pantry fixture used by F19 next-step tests
When the actor requests both F19 next read-only step and F20 guide card with the same options
Then F20 derives `statusClass`, `inspectionClass`, `readinessClass`, `safeHandoff`, `inspectionPreview`, `nextStepClass`, `nextCommand`, `nextRoute`, and `availableReadOnlyCommands` only from the F19 result
And F20 does not change status classification, decision factors, seed membership, rationale, handoff packet fields, readiness classification, inspection classification, limit behavior, include-risky behavior, check-first ordering, or next-command selection.

Scenario 7: limit semantics are preserved in guide commands
Given an authenticated actor with household context
And the pantry contains one use-soon item, five fresh supporting items, and two risky check-first items
When the actor requests pantry cooking guide card with `limit=3`
Then all copied F19 fields match F19 for the same limit
And `guideLines`, `nextCommand`, and `availableReadOnlyCommands` preserve the same `--limit 3` option
And the guide card does not change which safe items or check-first items F19 selected.

Scenario 8: include-risky remains warning-only
Given an authenticated actor with household context
And the pantry contains unknown-freshness tahini and fresh rice
When the actor requests pantry cooking guide card with `includeRisky=true`
Then rice remains the safe handoff inherited from F19/F18/F17
And tahini contributes only to `inspectionPreview` and inspect-first guide lines
And `nextCommand` and `availableReadOnlyCommands` preserve `--include-risky`
And tahini is not described as a recipe ingredient or safe cooking input.

Scenario 9: auth and household context fail closed before persistence
Given an anonymous actor or an authenticated actor without selected household context
When the actor requests pantry cooking guide card
Then the action returns the existing typed auth/household problem code pattern
And the persistence/query seam is not called.

Scenario 10: route and CLI preserve API-first boundaries
Given the API route is registered at `/pantry/cookable/status/guide`
When the user runs `fond pantry cookable status guide --limit 3 --include-risky`
Then the CLI calls the API route over HTTP with `limit=3&includeRisky=true`
And the CLI does not import pantry/database business logic directly
And the CLI sends no idempotency key.

Scenario 11: guide output is explicitly recipe-free, grocery-free, mutation-free, and health-free
Given any pantry fixture that produces guide output
When the API and CLI render the guide card
Then the output contains no named recipes, recipe instructions, meal plans, grocery suggestions, shopping lists, missing-ingredient suggestions, purchase guidance, calorie/nutrition claims, dietary/allergy guarantees, health advice, pantry mutation language, or cooking-session state
And the output includes an explicit “No recipe generated” or equivalent recipe-free disclaimer
And `deferredBecause` includes recipe, grocery, pantry mutation, cooking-session, and guide-only deferrals.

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

- `bun test packages/pantry/tests/pantry-cooking-guide.test.ts --timeout 30000`
- `bun test apps/api/src/routes/pantry-cooking-guide-route.test.ts apps/cli/src/cli.test.ts --timeout 30000`
- `bun test packages/pantry/tests/pantry-cooking-next.test.ts packages/pantry/tests/pantry-cooking-status-explanation.test.ts packages/pantry/tests/pantry-cooking-status.test.ts --timeout 30000`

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
- Confirmation that guide output composes F19 next read-only step and preserves F19/F18/F17/F16/F15/F14/F13/F12 output membership for matching inputs.
- Confirmation that the guide card is read-only, API-first, and sends no idempotency key.
- Confirmation that no production mutation/deploy, external service use, credential creation, DB schema change, recipe generation, named recipe/instructions, grocery generation/shopping suggestion, pantry mutation, health/life-data/accountability work, or cooking-session tracking occurred.
