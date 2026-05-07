# F13: Pantry seed explanation

Date: 2026-05-07
Status: Selected for implementation tasking
Selector task: t_e415657f
Parent review: t_c8b317e7 approved F12 pantry cooking seed at commit 4caa62b.

## Selected narrow slice

Add a deterministic, read-only explanation surface for the current pantry cooking seed: `pantry.seed.explain`, exposed through `GET /pantry/cookable/seed/explain[?limit=<n>&includeRisky=true]` and `fond pantry cookable seed why [--limit <n>] [--include-risky]`.

The slice should answer: “why did Fond choose this seed anchor and companions, and why did it exclude the check-first items?” It explains the F12 seed decision without changing the seed selection rules, generating a recipe, naming a meal, creating groceries, starting a cooking session, or mutating pantry state.

## Product rationale

F9 made cookable candidates visible, F10 explained one pantry item, F11 summarized cooking prep, and F12 selected one safe anchor plus companions. The next safest food-wedge increment is not recipe generation yet; it is trust and debuggability for the seed handoff.

This gives Brendan a CLI-first habit step now: run the seed, then ask why if the anchor looks surprising. It also creates a stable explanation contract future recipe-suggestion work can attach to its input packet so recipe quality investigations can distinguish “bad pantry seed” from “bad recipe generation.”

This is intentionally smaller than `recipe.suggestion.generate`, dietary validation, grocery generation, or cooking-session state. It stays inside the approved pantry/cooking bridge and reuses F9-F12 semantics.

## Proposed behavior

Action name: `pantry.seed.explain`

Route: `GET /pantry/cookable/seed/explain[?limit=<n>&includeRisky=true]`

CLI: `fond pantry cookable seed why [--limit <n>] [--include-risky]`

Default rules:

- Requires authenticated actor and household context before persistence/query work.
- Read-only: no writes, no idempotency key, no DB schema/migration, no new persistence model, and preferably no new database query beyond the existing pantry contents seam reused by F12.
- Reuses the exact F12 seed selection result for the same `limit` and `includeRisky` options. The explanation must not reimplement divergent anchor/companion/check-first selection.
- Reuses F9/F10 reason vocabulary for item-level signals: `use_soon`, `fresh`, `expired`, `unknown_freshness`, `low_confidence`, `stale`, and deterministic ordering/tie-breaks.
- Produces a typed result with:
  - `resultClass`: same class as the underlying seed: `ready`, `support_only`, `no_safe_candidates`, or `empty`.
  - `anchor`: the same anchor as F12 seed, or `null`.
  - `anchorReason`: machine-readable reasons plus a deterministic human sentence for why the anchor was selected, or `null` when no anchor exists.
  - `companionReasons`: one entry per companion explaining why it is safe support and why it was not selected as anchor.
  - `excludedReasons`: one entry per check-first item explaining why it was excluded from `anchor` and `companions`.
  - `selectionRules`: a compact ordered list of rules applied, e.g. “use-soon safe items before fresh support”, “risky items stay check-first”, and “limit applies to anchor plus companions only”.
  - `explanation`: a short deterministic CLI-ready paragraph.
  - `provenance`: action, actor, household, correlation ids, and a `seedActionName` of `pantry.cookable.seed`.
- CLI output is compact and operational, e.g.:
  - `Seed rationale: Salmon is the anchor because it is safe and use-soon.`
  - `Companions: Rice — fresh support; Carrots — fresh support.`
  - `Excluded: Spinach — low confidence, stale; Milk — expired.`
  - `No recipe generated; this only explains the pantry seed.`
- The API/CLI must not emit named recipes, recipe instructions, meal plans, grocery suggestions, shopping lists, missing-ingredient suggestions, purchase guidance, calorie/nutrition claims, health advice, dietary/allergy guarantees, or cooking-session state.

## BDD-style acceptance scenarios

Scenario 1: seed explanation justifies a use-soon anchor
Given an authenticated actor with household context
And the household pantry contains active salmon expiring tomorrow, active rice with fresh status, and active carrots with fresh status
When the actor asks why the pantry cooking seed was chosen
Then the result class is `ready`
And `anchor` is salmon, matching the F12 seed for the same inputs
And `anchorReason` says salmon was selected because it is safe and use-soon
And `companionReasons` include rice and carrots as fresh safe support in deterministic order
And `explanation` does not name a recipe or give cooking instructions
And provenance is `pantry.seed.explain` with `seedActionName` `pantry.cookable.seed`.

Scenario 2: higher-priority focus item explains why it beat another safe focus item
Given an authenticated actor with household context
And the household pantry contains active salmon expiring tomorrow, active chicken expiring in two days, and active rice with fresh status
When the actor asks why the pantry cooking seed was chosen
Then `anchor` is salmon because it is the highest-priority safe use-soon item by F9/F11/F12 ordering
And chicken appears in `companionReasons` as a safe use-soon companion that ranked after salmon
And rice appears in `companionReasons` as fresh support
And no item appears in both anchor and companion reason slots.

Scenario 3: support-only seed explains there is no urgent focus item
Given an authenticated actor with household context
And the pantry has active rice and canned beans with fresh status but no use-soon items
When the actor asks why the pantry cooking seed was chosen
Then the result class is `support_only`
And the anchor is the same first fresh supporting item selected by F12
And `anchorReason` says there was no urgent cook-first item and the anchor is fresh safe support
And `companionReasons` contain the remaining safe supporting items.

Scenario 4: excluded risky items explain why they are not seed ingredients
Given an authenticated actor with household context
And the pantry contains active salmon that is use-soon, expired milk, and stale low-confidence spinach
When the actor asks why the pantry cooking seed was chosen
Then salmon is the anchor
And milk and spinach appear only in `excludedReasons`
And their machine-readable reasons include `expired`, `low_confidence`, or `stale`
And neither the API nor CLI presents excluded items as seed ingredients.

Scenario 5: no safe candidates explains that inspection is required before cooking
Given an authenticated actor with household context
And the pantry only contains expired milk and stale spinach
When the actor asks why the pantry cooking seed was chosen
Then the result class is `no_safe_candidates`
And `anchor` and `anchorReason` are `null`
And `companionReasons` are empty
And `excludedReasons` explain why each active item needs inspection
And the CLI prints a no-safe-seed explanation without suggesting groceries or recipes.

Scenario 6: empty pantry explanation stays empty
Given an authenticated actor with household context
And the household pantry has no active items
When the actor asks why the pantry cooking seed was chosen
Then the result class is `empty`
And `anchor` and `anchorReason` are `null`
And companion and excluded reason lists are empty
And the CLI says there are no active pantry items to explain.

Scenario 7: limit explanation matches F12 limit semantics
Given an authenticated actor with household context
And the pantry contains one use-soon item, five fresh supporting items, and two risky check-first items
When the actor asks why the pantry cooking seed was chosen with `limit=3`
Then the explained anchor plus companion reason entries match the F12 seed anchor plus at most two companions
And all eligible excluded check-first reasons still appear separately
And `selectionRules` explicitly says the limit applies to anchor plus companions only, not excluded warnings.

Scenario 8: include-risky explains unknown freshness without promotion
Given an authenticated actor with household context
And the pantry contains unknown-freshness tahini and fresh rice
When the actor asks why the pantry cooking seed was chosen with `includeRisky=true`
Then rice is the safe anchor
And tahini appears only in `excludedReasons` with reason `unknown_freshness`
And tahini is not included in anchor or companion reason slots.

Scenario 9: auth and household context fail closed before persistence
Given an anonymous actor or authenticated actor without selected household context
When the actor asks why the pantry cooking seed was chosen
Then the action returns the existing typed auth/household problem code pattern
And the persistence/query seam is not called.

Scenario 10: route and CLI preserve API-first boundaries
Given the API route is registered at `/pantry/cookable/seed/explain`
When the user runs `fond pantry cookable seed why --limit 3 --include-risky`
Then the CLI calls the API route over HTTP with `limit=3&includeRisky=true`
And the CLI does not import pantry/database business logic directly.

Scenario 11: explanation parity with seed is enforced
Given any pantry fixture used by F12 seed tests
When the actor requests both `pantry.cookable.seed` and `pantry.seed.explain` with the same options
Then the explanation action returns the same `resultClass`, `anchor`, `companions`, and `checkFirst` membership as the seed action
And only adds rationale fields; it does not change seed behavior.

## Non-goals

- No LLM recipe generation.
- No named recipes, recipe package, recipe schema, recipe persistence, recipe search, recipe feedback model, recipe quality scoring, or meal plans.
- No grocery-list generation, shopping optimization, purchase flow, missing-ingredient shopping suggestions, store integration, or purchase decisions.
- No cooking-session tracking, cook start/stop state, recipe selection confirmation, post-cook feedback, serving decrement, partial quantity math, or pantry mutation.
- No dietary/allergy validation gate, health/life-data work, nutrition/calorie claims, medical advice, or dietary/allergy guarantees.
- No DB schema changes, migrations, new persistence model, or new database query unless reuse is impossible and documented.
- No new architecture pattern, package taxonomy change, registry overhaul, sync model change, auth-provider change, production deployment, credential creation, external service use, destructive cleanup, or external publishing.

## Verification commands for implementer

Run from `/Users/clyde/dev/fond`.

Targeted RED/GREEN evidence expected:

- `bun test packages/pantry/tests/pantry-seed-explain.test.ts --timeout 30000`
- `bun test apps/api/src/routes/pantry-seed-explain-route.test.ts apps/cli/src/cli.test.ts --timeout 30000`
- `bun test packages/pantry/tests/pantry-cookable-seed.test.ts packages/pantry/tests/pantry-cookable-brief.test.ts packages/pantry/tests/pantry-cookable-list.test.ts packages/pantry/tests/pantry-cookable-explain.test.ts --timeout 30000`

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
- Confirmation that the explanation action preserves F12 seed output membership for matching inputs.
- Confirmation that no production mutation/deploy, external service use, credential creation, DB schema change, recipe generation, grocery generation/shopping suggestion, pantry mutation, health/life-data/accountability work, or cooking-session tracking occurred.
