# F19: Pantry cooking next read-only step

Date: 2026-05-07
Status: Selected for implementation tasking
Selector task: t_75541af9
Parent review: t_34451867 approved F18 pantry cooking status explanation.

## Selected narrow slice

Add a deterministic, read-only next-step selector for the current pantry cooking status explanation: `pantry.cooking.next`, exposed through `GET /pantry/cookable/status/next[?limit=<n>&includeRisky=true]` and `fond pantry cookable status next [--limit <n>] [--include-risky]`.

The slice should answer: “what is the single safest read-only Fond command to run next from this pantry cooking state, and why?” It composes the F18 status explanation, which already composes F17 status, F16 inspection, F15 readiness, F14 handoff, F13 explanation, and F12 seed. It must not generate a recipe, name a meal, create groceries, start a cooking session, mutate pantry state, or introduce health/life-data behavior.

## Product rationale

F17 made the pantry-to-cooking state visible and F18 made the classification explainable. The remaining CLI usability gap is decision friction: after seeing a status and rationale, Brendan still has to choose from multiple read-only detail commands. The smallest safe next food wedge is a deterministic “next read-only step” packet that selects one existing detail command based on the already-tested F18/F17 state.

This keeps momentum toward a daily-use pantry/cooking habit without crossing into recipe generation, grocery suggestions, cooking-session tracking, pantry mutation, provider work, schema changes, sync, auth, or architecture changes. It also creates a stable contract a future higher-level cooking command can consume: first choose the safe read-only next step, then later decide whether an approved recipe/cooking slice may attach.

## Proposed behavior

Action name: `pantry.cooking.next`

Route: `GET /pantry/cookable/status/next[?limit=<n>&includeRisky=true]`

CLI: `fond pantry cookable status next [--limit <n>] [--include-risky]`

Default rules:

- Requires authenticated actor and household context before persistence/query work.
- Read-only: no writes, no idempotency key, no DB schema/migration, no new persistence model, and preferably no new database query beyond the existing F18/F17/F16 pantry contents seam.
- Composes the exact F18 `pantry.cooking.status.explain` result for the same `limit` and `includeRisky` options. The next-step action must not reimplement or diverge from F18 explanation, F17 status, F16 inspection, F15 readiness, F14 handoff, F13 rationale, or F12 seed semantics.
- Produces a typed result with:
  - `statusClass`: exact F18/F17 status class.
  - `inspectionClass`: exact F18/F17/F16 inspection class.
  - `readinessClass`: exact F18/F17/F16/F15 readiness class.
  - `safeHandoff`: exact F18 safe handoff.
  - `inspectionPreview`: exact F18 inspection preview names in deterministic order.
  - `availableReadOnlyCommands`: exact F18 `nextReadOnlyCommands` in deterministic order.
  - `nextStepClass`: one of `open_handoff`, `inspect_first`, `explain_status`, or `no_read_only_step`.
  - `nextCommand`: a single CLI command string selected from F18 `nextReadOnlyCommands`, or `fond pantry cookable status why ...` only when the status has no deeper read-only command but the F18 explanation is still useful, or `null` when no read-only step is appropriate.
  - `nextRoute`: route corresponding to `nextCommand`, or `null`.
  - `whyNext`: short deterministic CLI-ready rationale lines explaining why this one read-only command was selected.
  - `deferredBecause`: stable machine-readable deferrals such as `recipe_generation_deferred`, `grocery_generation_deferred`, `pantry_mutation_deferred`, and `cooking_session_deferred`.
  - `sourceActionName`: `pantry.cooking.status.explain`.
  - `statusRoute`: `/pantry/cookable/status`.
  - `explanationRoute`: `/pantry/cookable/status/explain`.
  - `provenance`: action, actor, household, correlation ids, and source action name.
- Next-step selection rules:
  - `ready`: select the handoff detail command when F18 lists one; class `open_handoff`.
  - `ready_with_inspection`: select the inspection detail command before the handoff command; class `inspect_first`.
  - `blocked_by_inspection`: select the inspection detail command; class `inspect_first`.
  - `empty`: select no command; class `no_read_only_step`. Do not suggest groceries, shopping, adding items, purchases, pantry mutation, or external services.
  - If F18 has no next command but has a useful explanation route, select `fond pantry cookable status why ...`; class `explain_status`. This is a fallback only and must not displace inspection/handoff detail when those are present.
- CLI output is compact and operational, e.g.:
  - `Next read-only step: fond pantry cookable ready inspect --limit 3`
  - `Why: status is ready with inspection, so inspect check-first pantry items before opening the handoff.`
  - `Available read-only details: fond pantry cookable ready inspect --limit 3; fond pantry cookable handoff --limit 3`
  - `No recipe generated; no pantry mutation queued.`
- The API/CLI must not emit named recipes, recipe instructions, meal plans, grocery suggestions, shopping lists, missing-ingredient suggestions, purchase guidance, calorie/nutrition claims, dietary/allergy guarantees, health advice, pantry mutations, or cooking-session state.

## BDD-style acceptance scenarios

Scenario 1: ready status selects handoff detail
Given an authenticated actor with household context
And the household pantry contains active salmon expiring tomorrow, active rice with fresh status, and active carrots with fresh status
When the actor requests the pantry cooking next read-only step
Then `statusClass` matches F18/F17 `ready`
And copied fields from F18 match exactly for the same inputs
And `availableReadOnlyCommands` matches F18 `nextReadOnlyCommands`
And `nextStepClass` is `open_handoff`
And `nextCommand` is the F18 handoff detail command
And `whyNext` explains that a safe handoff exists and no inspection is required
And provenance is `pantry.cooking.next` with `sourceActionName` `pantry.cooking.status.explain`.

Scenario 2: ready-with-inspection status selects inspection before handoff
Given an authenticated actor with household context
And the household pantry contains active salmon expiring tomorrow, active rice with fresh status, and stale low-confidence spinach
When the actor requests the pantry cooking next read-only step
Then `statusClass` matches F18/F17 `ready_with_inspection`
And `safeHandoff.anchorName` is salmon
And `inspectionPreview` contains spinach in F18 deterministic order
And `availableReadOnlyCommands` preserves F18 command ordering
And `nextStepClass` is `inspect_first`
And `nextCommand` is the first F18 inspection detail command, not the handoff command
And `whyNext` explains that inspection is recommended before opening the handoff.

Scenario 3: blocked-by-inspection status selects inspection detail only
Given an authenticated actor with household context
And the pantry only contains expired milk and stale low-confidence spinach
When the actor requests the pantry cooking next read-only step
Then `statusClass` matches F18/F17 `blocked_by_inspection`
And `safeHandoff.anchorName` is null
And `inspectionPreview` contains milk and spinach in F18 deterministic order
And `nextStepClass` is `inspect_first`
And `nextCommand` points to the inspection detail command
And the output does not suggest groceries, shopping, recipes, purchases, or a ready handoff.

Scenario 4: support-only readiness stays honest while still choosing a safe detail
Given an authenticated actor with household context
And the pantry has active rice and canned beans with fresh status plus unknown-freshness tahini included as risky
When the actor requests pantry cooking next read-only step with `includeRisky=true`
Then `statusClass`, `readinessClass`, `safeHandoff`, and `inspectionPreview` match F18 for the same inputs
And `nextCommand` follows the F18 command ordering for the resulting status
And `whyNext` says this is pantry support/status, not a recipe recommendation.

Scenario 5: empty pantry returns no read-only next step without grocery suggestions
Given an authenticated actor with household context
And the household pantry has no active items
When the actor requests the pantry cooking next read-only step
Then `statusClass` matches F18/F17 `empty`
And `availableReadOnlyCommands` matches F18 for the same empty input
And `nextStepClass` is `no_read_only_step`
And `nextCommand` and `nextRoute` are null
And `whyNext` explains that there are no active pantry items to route into cooking detail
And the output does not suggest adding groceries, shopping, purchases, missing ingredients, or external services.

Scenario 6: next-step output preserves F18 parity
Given any pantry fixture used by F18 status explanation tests
When the actor requests both F18 status explanation and F19 next read-only step with the same options
Then F19 derives `statusClass`, `inspectionClass`, `readinessClass`, `safeHandoff`, `inspectionPreview`, and `availableReadOnlyCommands` only from the F18 result
And F19 does not change status classification, decision factors, seed membership, rationale, handoff packet fields, readiness classification, inspection classification, limit behavior, include-risky behavior, or check-first ordering.

Scenario 7: limit semantics are preserved in selected commands
Given an authenticated actor with household context
And the pantry contains one use-soon item, five fresh supporting items, and two risky check-first items
When the actor requests pantry cooking next read-only step with `limit=3`
Then all copied F18 fields match F18 for the same limit
And `nextCommand`, `availableReadOnlyCommands`, and `whyNext` preserve the same `--limit 3` option
And the next-step selector does not change which safe items or check-first items F18 selected.

Scenario 8: include-risky remains warning-only
Given an authenticated actor with household context
And the pantry contains unknown-freshness tahini and fresh rice
When the actor requests pantry cooking next read-only step with `includeRisky=true`
Then rice remains the safe handoff inherited from F18/F17
And tahini contributes only to `inspectionPreview` and inspection rationale
And `nextCommand` and `availableReadOnlyCommands` preserve `--include-risky`
And tahini is not counted as safe, presented as a companion, or described as recipe input.

Scenario 9: auth and household context fail closed before persistence
Given an anonymous actor or an authenticated actor without selected household context
When the actor requests pantry cooking next read-only step
Then the action returns the existing typed auth/household problem code pattern
And the persistence/query seam is not called.

Scenario 10: route and CLI preserve API-first boundaries
Given the API route is registered at `/pantry/cookable/status/next`
When the user runs `fond pantry cookable status next --limit 3 --include-risky`
Then the CLI calls the API route over HTTP with `limit=3&includeRisky=true`
And the CLI does not import pantry/database business logic directly
And the CLI sends no idempotency key.

Scenario 11: next-step output is explicitly recipe-free, grocery-free, mutation-free, and health-free
Given any pantry fixture that produces next-step output
When the API and CLI render the next read-only step
Then the output contains no named recipes, recipe instructions, meal plans, grocery suggestions, shopping lists, missing-ingredient suggestions, purchase guidance, calorie/nutrition claims, dietary/allergy guarantees, health advice, pantry mutation language, or cooking-session state
And the output includes an explicit “No recipe generated” or equivalent recipe-free disclaimer
And `deferredBecause` includes recipe, grocery, pantry mutation, and cooking-session deferrals.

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

- `bun test packages/pantry/tests/pantry-cooking-next.test.ts --timeout 30000`
- `bun test apps/api/src/routes/pantry-cooking-next-route.test.ts apps/cli/src/cli.test.ts --timeout 30000`
- `bun test packages/pantry/tests/pantry-cooking-status-explanation.test.ts packages/pantry/tests/pantry-cooking-status.test.ts packages/pantry/tests/pantry-cooking-inspection.test.ts --timeout 30000`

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
- Confirmation that next-step selection composes F18 status explanation and preserves F18/F17/F16/F15/F14/F13/F12 output membership for matching inputs.
- Confirmation that the selected next command is read-only, API-first, and sends no idempotency key.
- Confirmation that no production mutation/deploy, external service use, credential creation, DB schema change, recipe generation, named recipe/instructions, grocery generation/shopping suggestion, pantry mutation, health/life-data/accountability work, or cooking-session tracking occurred.
