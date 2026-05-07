# F12: Pantry cooking seed

Date: 2026-05-07
Status: Selected for implementation tasking
Selector task: t_20f1de72
Parent review: t_02549156 approved F11 pantry cooking brief at commit 7f987f8.

## Selected narrow slice

Add a deterministic, read-only pantry cooking seed: `pantry.cookable.seed`, exposed through `GET /pantry/cookable/seed` and `fond pantry cookable seed`.

The slice should answer: “if I am about to cook manually or ask a future recipe generator for help, what is the single safest pantry anchor and companion set to start from?” It narrows the F11 brief into one recipe-ready ingredient seed without generating a recipe, naming a meal, creating a grocery list, or starting cooking-session state.

## Product rationale

F9 made cookable candidates visible, F10 explained individual classifications, and F11 produced a compact cooking-prep brief. The next safest food-wedge increment is not recipe generation yet; it is the deterministic handoff between pantry state and future cooking/recipe work.

This gives Brendan one more CLI-first habit step now: after seeing the brief, he can ask for the seed ingredient set and manually cook around it. It also creates a stable contract a later recipe-suggestion slice can consume without re-deciding anchor selection, safe companion selection, or check-first exclusion rules.

## Proposed behavior

Action name: `pantry.cookable.seed`

Route: `GET /pantry/cookable/seed[?limit=<n>&includeRisky=true]`

CLI: `fond pantry cookable seed [--limit <n>] [--include-risky]`

Default rules:

- Requires authenticated actor and household context before persistence/query work.
- Read-only: no writes, no idempotency key, no schema change, no new database query required unless the implementer demonstrates reuse is not possible.
- Reuses F9/F11 cookable classification and ordering semantics for active pantry items only.
- Produces a typed result with:
  - `resultClass`: `ready`, `support_only`, `no_safe_candidates`, or `empty`.
  - `anchor`: the single safest starting ingredient, or `null` when no safe item exists.
  - `companions`: remaining safe ingredients that can support the anchor, in deterministic F9/F11 order.
  - `checkFirst`: risky/check-first candidates with machine-readable reasons.
  - `seed`: a short deterministic human string suitable for CLI display.
  - `provenance`: action, actor, household, and correlation ids.
- Anchor selection:
  - Prefer the first safe `use_soon` focus item by F9 cookable priority.
  - If there are no use-soon focus items but fresh supporting items exist, use the first fresh supporting item as the anchor and return `support_only`.
  - If there are no safe items, `anchor` is `null` and result class is `no_safe_candidates` or `empty`.
- Companion selection:
  - Includes safe non-anchor focus/supporting items after the anchor, preserving deterministic F9/F11 ordering.
  - Default safe item limit is 5 unless `limit` is provided; the limit applies to `anchor + companions`, not to `checkFirst` warnings.
- Risky/check-first items are never promoted into `anchor` or `companions`, even when `includeRisky=true`; the flag only controls whether unknown-freshness risky items are surfaced consistently with F9/F11.
- CLI output is compact and operational, e.g.:
  - `Anchor: salmon — use soon; expires 2026-05-08`
  - `Companions: rice, carrots`
  - `Check first: spinach — low confidence, stale`
  - `No recipe generated; use this as a pantry seed only.`
- The API/CLI must not emit named recipes, recipe instructions, meal plans, grocery suggestions, shopping lists, missing-ingredient suggestions, calorie/nutrition claims, health advice, dietary/allergy guarantees, or cooking-session state.

## BDD-style acceptance scenarios

Scenario 1: use-soon item becomes the cooking seed anchor
Given an authenticated actor with household context
And the household pantry contains active salmon expiring tomorrow, active rice with fresh status, and active carrots with fresh status
When the actor requests the pantry cooking seed
Then the result class is `ready`
And `anchor` is salmon
And `companions` include rice and carrots in deterministic order
And `seed` tells the user to start from salmon without naming a recipe or cooking instructions
And provenance is `pantry.cookable.seed` with actor, household, and correlation ids.

Scenario 2: multiple focus items choose the highest-priority anchor deterministically
Given an authenticated actor with household context
And the household pantry contains active salmon expiring tomorrow, active chicken expiring in two days, and active rice with fresh status
When the actor requests the pantry cooking seed
Then `anchor` is salmon because it has the highest F9/F11 cookable priority
And chicken and rice appear in `companions` after the anchor in deterministic order
And no safe item appears in both `anchor` and `companions`.

Scenario 3: fresh-only pantry still produces a support-only seed
Given an authenticated actor with household context
And the pantry has active rice and canned beans with fresh status but no use-soon items
When the actor requests the pantry cooking seed
Then the result class is `support_only`
And `anchor` is the first fresh supporting item by deterministic F9/F11 order
And `companions` contain the remaining safe supporting items
And the seed says there is no urgent cook-first item.

Scenario 4: check-first items remain excluded from the seed
Given an authenticated actor with household context
And the pantry contains active salmon that is use-soon, expired milk, and stale low-confidence spinach
When the actor requests the pantry cooking seed
Then salmon is the `anchor`
And milk and spinach appear only in `checkFirst` with reasons such as `expired`, `low_confidence`, or `stale`
And neither the API nor CLI presents check-first items as seed ingredients.

Scenario 5: no safe candidates produces no anchor
Given an authenticated actor with household context
And the pantry only contains expired milk and stale spinach
When the actor requests the pantry cooking seed
Then the result class is `no_safe_candidates`
And `anchor` is `null`
And `companions` are empty
And `checkFirst` explains why each item needs inspection
And the CLI prints a no-safe-seed message without suggesting groceries or recipes.

Scenario 6: empty pantry stays empty
Given an authenticated actor with household context
And the household pantry has no active items
When the actor requests the pantry cooking seed
Then the result class is `empty`
And `anchor` is `null`
And `companions` and `checkFirst` are empty
And the CLI says there are no active pantry items to seed.

Scenario 7: limit applies to anchor plus companions only
Given an authenticated actor with household context
And the pantry contains one use-soon item, five fresh supporting items, and two risky check-first items
When the actor requests the pantry cooking seed with `limit=3`
Then the response contains one `anchor` and at most two `companions`
And all eligible check-first warnings still appear separately
And ordering remains deterministic by F9/F11 cookable priority.

Scenario 8: include-risky is explicit and does not promote unknown-freshness items
Given an authenticated actor with household context
And the pantry contains unknown-freshness tahini and fresh rice
When the actor requests the pantry cooking seed with `includeRisky=true`
Then rice is the safe `anchor`
And tahini appears only in `checkFirst` with reason `unknown_freshness`
And tahini is not included in `anchor` or `companions`.

Scenario 9: auth and household context fail closed before persistence
Given an anonymous actor or authenticated actor without selected household context
When the actor requests the pantry cooking seed
Then the action returns the existing typed auth/household problem code pattern
And the persistence/query seam is not called.

Scenario 10: route and CLI preserve API-first boundaries
Given the API route is registered at `/pantry/cookable/seed`
When the user runs `fond pantry cookable seed --limit 3 --include-risky`
Then the CLI calls the API route over HTTP with `limit=3&includeRisky=true`
And the CLI does not import pantry/database business logic directly.

## Non-goals

- No LLM recipe generation.
- No named recipes, recipe package, recipe schema, recipe persistence, recipe search, recipe feedback model, or recipe quality scoring.
- No grocery-list generation, shopping optimization, purchase flow, missing-ingredient shopping suggestions, or purchase decisions.
- No cooking-session tracking, cook start/stop state, recipe selection confirmation, post-cook feedback, serving decrement, or pantry mutation.
- No dietary/allergy validation gate, health/life-data work, nutrition/calorie claims, medical advice, or dietary/allergy guarantees.
- No partial quantity math, bulk consume/discard mutation, or pantry check-in confirmation flow.
- No DB schema changes, migrations, new persistence model, or new database query unless reuse is impossible and documented.
- No new architecture pattern, package taxonomy change, registry overhaul, sync model change, auth-provider change, production deployment, credential creation, external service use, destructive cleanup, or external publishing.

## Verification commands for implementer

Run from `/Users/clyde/dev/fond`.

Targeted RED/GREEN evidence expected:

- `bun test packages/pantry/tests/pantry-cookable-seed.test.ts --timeout 30000`
- `bun test apps/api/src/routes/pantry-cookable-seed-route.test.ts apps/cli/src/cli.test.ts --timeout 30000`
- `bun test packages/pantry/tests/pantry-cookable-brief.test.ts packages/pantry/tests/pantry-cookable-list.test.ts packages/pantry/tests/pantry-cookable-explain.test.ts --timeout 30000`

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
- Confirmation that no production mutation/deploy, external service use, credential creation, DB schema change, recipe generation, grocery generation/shopping suggestion, or cooking-session tracking occurred.
