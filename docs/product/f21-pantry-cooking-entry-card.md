# F21: Pantry cooking entry card

Date: 2026-05-07
Status: Selected for implementation tasking
Selector task: t_22c16f8f
Parent review: t_a8c9a387 approved F20 pantry cooking guide card.

## Selected narrow slice

Add a deterministic, read-only pantry cooking entry card over the current guide result: `pantry.cooking.entry`, exposed through `GET /pantry/cookable/status/entry[?limit=<n>&includeRisky=true]` and `fond pantry cookable status entry [--limit <n>] [--include-risky]`.

The slice should answer: “what is the one compact pantry-cooking entry point I can safely look at right now?” It composes F20 `pantry.cooking.guide`, which already composes F19/F18/F17/F16/F15/F14/F13/F12. It must not generate a recipe, name a meal, create groceries, start a cooking session, mutate pantry state, introduce health/life-data behavior, create a new decision engine, or change package/API architecture.

## Product rationale

F20 made the read-only pantry cooking guide useful, but the daily CLI habit still has a discoverability problem: the operator has to know that `status guide` is the terminal-ready food wedge. F21 makes that guide consumable as a deliberate entry card with a stable headline, entry state, and primary read-only command while preserving F20 as the source of truth.

This is the smallest safe next food-wedge increment because it improves the CLI/API surface area without crossing into recipes, groceries, pantry mutation, cooking-session state, schema work, provider work, deployment, auth, sync, or architecture changes. It is intentionally a presentation/contract layer over F20, not a new pantry classifier.

## Proposed behavior

Action name: `pantry.cooking.entry`

Route: `GET /pantry/cookable/status/entry[?limit=<n>&includeRisky=true]`

CLI: `fond pantry cookable status entry [--limit <n>] [--include-risky]`

Default rules:

- Requires authenticated actor and household context before persistence/query work.
- Read-only: no writes, no idempotency key, no DB schema/migration, no new persistence model, and preferably no new database query beyond the existing F20/F19 pantry contents seam.
- Composes the exact F20 `pantry.cooking.guide` result for the same `limit` and `includeRisky` options. The entry action must not reimplement or diverge from F20 guide lines/sections, F19 next-step selection, F18 explanation, F17 status, F16 inspection, F15 readiness, F14 handoff, F13 rationale, or F12 seed semantics.
- Produces a typed result with:
  - `entryState`: one of `ready`, `inspect_first`, `support_only`, or `empty`.
  - `headline`: one deterministic CLI-ready line.
  - `primaryCommand`: exact F20 `nextCommand`, or `null` when F20 has none.
  - `primaryRoute`: exact F20 `nextRoute`, or `null` when F20 has none.
  - `guideCommand`: `fond pantry cookable status guide` with matching option flags.
  - `guideRoute`: `/pantry/cookable/status/guide`.
  - `statusClass`, `inspectionClass`, `readinessClass`, `safeHandoff`, `inspectionPreview`, `nextStepClass`, `availableReadOnlyCommands`: exact F20 copied fields.
  - `entryLines`: compact deterministic lines in this order: headline, optional safe handoff, optional inspect-first preview, optional primary read-only command, guide command, deferral disclaimer.
  - `deferredBecause`: exact F20 deferrals plus `entry_only_deferred`.
  - `sourceActionName`: `pantry.cooking.guide`.
  - `provenance`: action, actor, household, correlation ids, and source action name.
- Entry-state rules:
  - `ready`: F20 status is `ready` and F20 next step opens handoff detail.
  - `inspect_first`: F20 status is `ready_with_inspection` or `blocked_by_inspection`, or F20 next step class is `inspect_first`.
  - `support_only`: F20 readiness class is `support_only_ready` and status is not inspection-blocked.
  - `empty`: F20 next step class is `no_read_only_step` or F20 status is `empty`.
- Headline rules:
  - `ready`: `Pantry entry: ready read-only handoff available.`
  - `inspect_first`: `Pantry entry: inspect pantry items before cooking decisions.`
  - `support_only`: `Pantry entry: safe pantry support is visible; no recipe recommendation.`
  - `empty`: `Pantry entry: no active pantry items available for cooking guidance.`
- CLI output must be compact and operational, e.g.:
  - `Pantry entry: inspect pantry items before cooking decisions.`
  - `Inspect first: spinach`
  - `Primary read-only command: fond pantry cookable ready inspect --limit 3`
  - `Guide: fond pantry cookable status guide --limit 3`
  - `No recipe generated; no groceries suggested; no pantry mutation queued.`
- The API/CLI must not emit named recipes, recipe instructions, meal plans, grocery suggestions, shopping lists, missing-ingredient suggestions, purchase guidance, calorie/nutrition claims, dietary/allergy guarantees, health advice, pantry mutations, or cooking-session state.

## BDD-style acceptance scenarios

Scenario 1: ready pantry entry opens the inherited handoff command
Given an authenticated actor with household context
And the household pantry contains active salmon expiring tomorrow, active rice with fresh status, and active carrots with fresh status
When the actor requests the pantry cooking entry card
Then `statusClass`, `inspectionClass`, `readinessClass`, `safeHandoff`, `inspectionPreview`, `nextStepClass`, `primaryCommand`, `primaryRoute`, and `availableReadOnlyCommands` match F20 for the same inputs
And `entryState` is `ready`
And `headline` is `Pantry entry: ready read-only handoff available.`
And `primaryCommand` is the F20 handoff detail command
And provenance is `pantry.cooking.entry` with `sourceActionName` `pantry.cooking.guide`.

Scenario 2: ready-with-inspection entry keeps inspection first
Given an authenticated actor with household context
And the household pantry contains active salmon expiring tomorrow, active rice with fresh status, and stale low-confidence spinach
When the actor requests the pantry cooking entry card
Then copied F20 fields match exactly for the same inputs
And `entryState` is `inspect_first`
And `entryLines` include spinach in an inspect-first line
And `primaryCommand` is the F20 inspection command, not the handoff command
And the guide command preserves the same limit/include-risky options.

Scenario 3: blocked-by-inspection entry does not promote a ready handoff
Given an authenticated actor with household context
And the pantry only contains expired milk and stale low-confidence spinach
When the actor requests the pantry cooking entry card
Then `statusClass` matches F20/F19/F18/F17 `blocked_by_inspection`
And `safeHandoff.anchorName` is null
And `entryState` is `inspect_first`
And `entryLines` include the F20 inspection preview in deterministic order
And the output does not suggest groceries, shopping, recipes, purchases, or a ready handoff.

Scenario 4: support-only entry stays explicitly non-recipe
Given an authenticated actor with household context
And the pantry has active rice and canned beans with fresh status plus unknown-freshness tahini included as risky
When the actor requests pantry cooking entry card with `includeRisky=true`
Then copied F20 fields match exactly for the same inputs
And `entryState` is `support_only` unless F20 requires inspection first
And `headline` says safe pantry support is visible, not that a recipe is recommended
And tahini appears only in inspection/check-first context.

Scenario 5: empty pantry entry stops without grocery suggestions
Given an authenticated actor with household context
And the household pantry has no active items
When the actor requests the pantry cooking entry card
Then `statusClass` matches F20/F19/F18/F17 `empty`
And `entryState` is `empty`
And `primaryCommand` and `primaryRoute` are null
And `entryLines` explain that no active pantry items are available for cooking guidance
And the output does not suggest adding groceries, shopping, purchases, missing ingredients, or external services.

Scenario 6: entry output preserves F20 parity
Given any pantry fixture used by F20 guide tests
When the actor requests both F20 guide and F21 entry with the same options
Then F21 derives copied fields, `primaryCommand`, and `primaryRoute` only from F20
And F21 does not change guide lines/sections, status classification, next-step selection, safe handoff, inspection preview, limit behavior, include-risky behavior, or deferral semantics.

Scenario 7: limit semantics are preserved in entry and guide commands
Given an authenticated actor with household context
And the pantry contains one use-soon item, five fresh supporting items, and two risky check-first items
When the actor requests pantry cooking entry card with `limit=3`
Then all copied F20 fields match F20 for the same limit
And `primaryCommand`, `guideCommand`, and `availableReadOnlyCommands` preserve the same `--limit 3` option
And the entry card does not change which safe items or check-first items F20 selected.

Scenario 8: include-risky remains warning-only
Given an authenticated actor with household context
And the pantry contains unknown-freshness tahini and fresh rice
When the actor requests pantry cooking entry card with `includeRisky=true`
Then rice remains the safe handoff inherited from F20/F19/F18/F17
And tahini contributes only to `inspectionPreview` and inspect-first entry lines
And `primaryCommand`, `guideCommand`, and `availableReadOnlyCommands` preserve `--include-risky`
And tahini is not described as a recipe ingredient or safe cooking input.

Scenario 9: auth and household context fail closed before persistence
Given an anonymous actor or an authenticated actor without selected household context
When the actor requests pantry cooking entry card
Then the action returns the existing typed auth/household problem code pattern
And the persistence/query seam is not called.

Scenario 10: route and CLI preserve API-first boundaries
Given the API route is registered at `/pantry/cookable/status/entry`
When the user runs `fond pantry cookable status entry --limit 3 --include-risky`
Then the CLI calls the API route over HTTP with `limit=3&includeRisky=true`
And the CLI does not import pantry/database business logic directly
And the CLI sends no idempotency key.

Scenario 11: entry output is explicitly recipe-free, grocery-free, mutation-free, and health-free
Given any pantry fixture that produces entry output
When the API and CLI render the entry card
Then the output contains no named recipes, recipe instructions, meal plans, grocery suggestions, shopping lists, missing-ingredient suggestions, purchase guidance, calorie/nutrition claims, dietary/allergy guarantees, health advice, pantry mutation language, or cooking-session state
And the output includes an explicit “No recipe generated” or equivalent recipe-free disclaimer
And `deferredBecause` includes recipe, grocery, pantry mutation, cooking-session, guide-only, and entry-only deferrals.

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

- `bun test packages/pantry/tests/pantry-cooking-entry.test.ts --timeout 30000`
- `bun test apps/api/src/routes/pantry-cooking-entry-route.test.ts apps/cli/src/cli.test.ts --timeout 30000`
- `bun test packages/pantry/tests/pantry-cooking-guide.test.ts packages/pantry/tests/pantry-cooking-next.test.ts packages/pantry/tests/pantry-cooking-status-explanation.test.ts --timeout 30000`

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
- Confirmation that entry output composes F20 guide and preserves F20/F19/F18/F17/F16/F15/F14/F13/F12 output membership for matching inputs.
- Confirmation that the entry card is read-only, API-first, and sends no idempotency key.
- Confirmation that no production mutation/deploy, external service use, credential creation, DB schema change, recipe generation, named recipe/instructions, grocery generation/shopping suggestion, pantry mutation, health/life-data/accountability work, or cooking-session tracking occurred.
