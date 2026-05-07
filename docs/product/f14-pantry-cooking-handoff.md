# F14: Pantry cooking handoff packet

Date: 2026-05-07
Status: Selected for implementation tasking
Selector task: t_f4dd9ad2
Parent review: t_85e71100 approved F13 pantry seed explanation at commit 10ae2ee.

## Selected narrow slice

Add a deterministic, read-only cooking handoff packet for the current pantry seed: `pantry.cooking.handoff`, exposed through `GET /pantry/cookable/handoff[?limit=<n>&includeRisky=true]` and `fond pantry cookable handoff [--limit <n>] [--include-risky]`.

The slice should answer: “what compact, safe, recipe-free packet should I put in front of myself before deciding what to cook or before a future recipe generator consumes the pantry seed?” It composes the F12 seed and F13 explanation into a single user-visible handoff without generating a recipe, naming a meal, creating groceries, starting a cooking session, or mutating pantry state.

## Product rationale

F9 made cookable candidates visible, F10 explained one pantry item, F11 summarized cooking prep, F12 selected one safe anchor plus companions, and F13 explained why that seed was selected. The next smallest food-wedge increment is a stable cooking handoff packet that turns those parts into one compact CLI/API response future recipe work can consume.

This is useful now because Brendan can run one command, see the seed, why it was selected, what to inspect first, and what Fond explicitly is not doing yet. It is also the safest bridge toward recipe usefulness: recipe generation can later attach to this packet as input, while F14 itself remains deterministic, read-only, and does not introduce recipe quality, grocery, or cooking-session state.

This is intentionally smaller than `recipe.suggestion.generate`, grocery generation, serving decrement, recipe feedback, dietary/allergy validation, or an LLM/tool-calling recipe package. It stays inside the approved pantry/cooking bridge and reuses F12/F13 semantics.

## Proposed behavior

Action name: `pantry.cooking.handoff`

Route: `GET /pantry/cookable/handoff[?limit=<n>&includeRisky=true]`

CLI: `fond pantry cookable handoff [--limit <n>] [--include-risky]`

Default rules:

- Requires authenticated actor and household context before persistence/query work.
- Read-only: no writes, no idempotency key, no DB schema/migration, no new persistence model, and preferably no new database query beyond the existing pantry contents seam reused by F12/F13.
- Reuses the exact F13 explanation result for the same `limit` and `includeRisky` options. The handoff must not reimplement or diverge from F12 seed membership or F13 rationale.
- Reuses F9-F13 reason vocabulary and deterministic ordering: `use_soon`, `fresh`, `expired`, `unknown_freshness`, `low_confidence`, `stale`, and `no_urgent_cook_first`.
- Produces a typed result with:
  - `resultClass`: same class as the underlying seed/explanation: `ready`, `support_only`, `no_safe_candidates`, or `empty`.
  - `seed`: the same anchor, companions, and check-first membership as F12/F13 for matching inputs.
  - `rationale`: the F13 anchor/companion/excluded reasons and selection rules, or direct references to those fields if the implementer composes the existing result type.
  - `safeToUse`: ordered names/ids for anchor plus companions only.
  - `checkFirst`: ordered risky/check-first items with machine-readable reasons.
  - `handoff`: a short deterministic CLI-ready paragraph that states the anchor, companion set, check-first warnings, and explicitly says no recipe was generated.
  - `packet`: a compact structured payload for future recipe work, with fields such as `anchorName`, `companionNames`, `avoidNames`, `reasonSummary`, and `sourceActionName`; it must not contain named recipes, instructions, shopping suggestions, dietary guarantees, or calories.
  - `provenance`: action, actor, household, correlation ids, and a `sourceActionName` of `pantry.seed.explain` with `seedActionName` `pantry.cookable.seed`.
- CLI output is compact and operational, e.g.:
  - `Cooking handoff: Start from salmon; safe companions: rice, carrots.`
  - `Why: salmon is safe and use-soon.`
  - `Check first: spinach — low confidence, stale; milk — expired.`
  - `No recipe generated; use this as a pantry-to-cooking packet only.`
- The API/CLI must not emit named recipes, recipe instructions, meal plans, grocery suggestions, shopping lists, missing-ingredient suggestions, purchase guidance, calorie/nutrition claims, health advice, dietary/allergy guarantees, or cooking-session state.

## BDD-style acceptance scenarios

Scenario 1: ready seed produces a compact cooking handoff
Given an authenticated actor with household context
And the household pantry contains active salmon expiring tomorrow, active rice with fresh status, and active carrots with fresh status
When the actor requests the pantry cooking handoff
Then the result class is `ready`
And `seed.anchor` is salmon, matching F12 and F13 for the same inputs
And `safeToUse` contains salmon, rice, and carrots in deterministic seed order
And `handoff` says to start from salmon with rice and carrots as safe companions
And `handoff` does not name a recipe or give cooking instructions
And provenance is `pantry.cooking.handoff` with `sourceActionName` `pantry.seed.explain` and `seedActionName` `pantry.cookable.seed`.

Scenario 2: handoff preserves F13 rationale without divergence
Given an authenticated actor with household context
And the household pantry contains active salmon expiring tomorrow, active chicken expiring in two days, and active rice with fresh status
When the actor requests both the seed explanation and the cooking handoff with the same options
Then the handoff returns the same result class, anchor, companions, check-first membership, anchor reason, companion reasons, excluded reasons, and selection rules as F13
And chicken appears only once as a safe companion after salmon
And no item is duplicated across anchor and companion slots.

Scenario 3: support-only handoff is still useful but honest
Given an authenticated actor with household context
And the pantry has active rice and canned beans with fresh status but no use-soon items
When the actor requests the pantry cooking handoff
Then the result class is `support_only`
And the anchor is the same first fresh supporting item selected by F12/F13
And `handoff` says there is no urgent cook-first item
And `packet.reasonSummary` says the handoff is built from fresh support only, not a recipe recommendation.

Scenario 4: check-first items stay warnings, not cooking inputs
Given an authenticated actor with household context
And the pantry contains active salmon that is use-soon, expired milk, and stale low-confidence spinach
When the actor requests the pantry cooking handoff
Then salmon appears in `safeToUse`
And milk and spinach appear only in `checkFirst` and `packet.avoidNames`
And their machine-readable reasons include `expired`, `low_confidence`, or `stale`
And neither the API nor CLI presents excluded items as seed ingredients or recipe ingredients.

Scenario 5: no safe candidates produces an inspection handoff, not a recipe or grocery suggestion
Given an authenticated actor with household context
And the pantry only contains expired milk and stale spinach
When the actor requests the pantry cooking handoff
Then the result class is `no_safe_candidates`
And safe-to-use/anchor/companion fields are empty or null
And check-first fields explain why each active item needs inspection
And the CLI prints a no-safe-handoff message without suggesting groceries, shopping, recipes, or purchases.

Scenario 6: empty pantry stays empty
Given an authenticated actor with household context
And the household pantry has no active items
When the actor requests the pantry cooking handoff
Then the result class is `empty`
And safe-to-use, packet companion, and check-first lists are empty
And the CLI says there are no active pantry items to hand off
And the result does not suggest adding groceries.

Scenario 7: limit semantics match F12/F13
Given an authenticated actor with household context
And the pantry contains one use-soon item, five fresh supporting items, and two risky check-first items
When the actor requests the pantry cooking handoff with `limit=3`
Then safe-to-use contains the F12/F13 anchor plus at most two companions
And all eligible check-first warnings still appear separately
And `packet` reflects only the limited safe seed plus complete check-first warnings
And selection rules say the limit applies to anchor plus companions only.

Scenario 8: include-risky is explicit and still does not promote unknown freshness
Given an authenticated actor with household context
And the pantry contains unknown-freshness tahini and fresh rice
When the actor requests the pantry cooking handoff with `includeRisky=true`
Then rice is the safe anchor
And tahini appears only in check-first/avoid fields with reason `unknown_freshness`
And tahini is not included in safe-to-use or companion fields.

Scenario 9: auth and household context fail closed before persistence
Given an anonymous actor or authenticated actor without selected household context
When the actor requests the pantry cooking handoff
Then the action returns the existing typed auth/household problem code pattern
And the persistence/query seam is not called.

Scenario 10: route and CLI preserve API-first boundaries
Given the API route is registered at `/pantry/cookable/handoff`
When the user runs `fond pantry cookable handoff --limit 3 --include-risky`
Then the CLI calls the API route over HTTP with `limit=3&includeRisky=true`
And the CLI does not import pantry/database business logic directly.

Scenario 11: packet is explicitly recipe-free and grocery-free
Given any pantry fixture that produces a ready or support-only handoff
When the API and CLI render the handoff packet
Then the output contains no named recipes, recipe instructions, meal plans, grocery suggestions, shopping lists, missing-ingredient suggestions, purchase guidance, calorie/nutrition claims, dietary/allergy guarantees, or health advice
And the output includes an explicit “No recipe generated” or equivalent recipe-free disclaimer.

## Non-goals

- No LLM recipe generation.
- No named recipes, recipe package, recipe schema, recipe persistence, recipe search, recipe feedback model, recipe quality scoring, meal plans, or recipe instructions.
- No grocery-list generation, shopping optimization, purchase flow, missing-ingredient shopping suggestions, store integration, purchase decisions, or grocery mutation.
- No cooking-session tracking, cook start/stop state, recipe selection confirmation, post-cook feedback, serving decrement, partial quantity math, or pantry mutation.
- No dietary/allergy validation gate, health/life-data work, nutrition/calorie claims, medical advice, or dietary/allergy guarantees.
- No DB schema changes, migrations, new persistence model, or new database query unless reuse is impossible and documented.
- No new architecture pattern, package taxonomy change, registry overhaul, sync model change, auth-provider change, production deployment, credential creation, external service use, destructive cleanup, or external publishing.

## Verification commands for implementer

Run from `/Users/clyde/dev/fond`.

Targeted RED/GREEN evidence expected:

- `bun test packages/pantry/tests/pantry-cooking-handoff.test.ts --timeout 30000`
- `bun test apps/api/src/routes/pantry-cooking-handoff-route.test.ts apps/cli/src/cli.test.ts --timeout 30000`
- `bun test packages/pantry/tests/pantry-seed-explain.test.ts packages/pantry/tests/pantry-cookable-seed.test.ts packages/pantry/tests/pantry-cookable-brief.test.ts packages/pantry/tests/pantry-cookable-list.test.ts packages/pantry/tests/pantry-cookable-explain.test.ts --timeout 30000`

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
- Confirmation that the handoff composes F13 seed explanation and preserves F12 seed output membership for matching inputs.
- Confirmation that no production mutation/deploy, external service use, credential creation, DB schema change, recipe generation, named recipe/instructions, grocery generation/shopping suggestion, pantry mutation, health/life-data/accountability work, or cooking-session tracking occurred.
