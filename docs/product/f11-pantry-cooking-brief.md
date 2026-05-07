# F11: Pantry cooking brief

Date: 2026-05-07
Status: Selected for implementation tasking
Selector task: t_42d9ba7b
Parent review: t_832bde25 approved F10 pantry cookable explanation at commit 3e3ec4a.

## Selected narrow slice

Add a deterministic, read-only pantry cooking brief: `pantry.cookable.brief`, exposed through `GET /pantry/cookable/brief` and `fond pantry cookable brief`.

The slice should answer: “what safe pantry items should I put in front of myself before deciding what to cook?” It composes the existing F9/F10 pantry cookable semantics into one compact cooking-prep summary without generating recipes, naming meals, creating grocery lists, or opening cooking-session state.

## Product rationale

F9 made safe/check-first cookable candidates visible. F10 made individual classifications explainable. The next smallest user-visible step toward recipes/cooking is not a recipe engine; it is a stable, tested brief that future recipe or cooking flows can consume as input.

This gives Brendan a CLI-first habit loop now: run one command, see the safe focus ingredients, supporting ingredients, and check-first warnings, then decide what to cook manually. It also creates a deterministic contract for the eventual recipe suggestion slice without introducing a recipe package or new persistence.

## Proposed behavior

Action name: `pantry.cookable.brief`

Route: `GET /pantry/cookable/brief[?limit=<n>&includeRisky=true]`

CLI: `fond pantry cookable brief [--limit <n>] [--include-risky]`

Default rules:

- Requires authenticated actor and household context before persistence/query work.
- Read-only: no writes, no idempotency key, no schema change, no new database query required unless the implementer demonstrates reuse is not possible.
- Reuses F9 cookable classification and ordering semantics for active pantry items only.
- Produces a typed result with:
  - `resultClass`: `ready`, `support_only`, `no_safe_candidates`, or `empty`.
  - `focus`: top safe primary/use-soon candidates, ordered by F9 cookable priority.
  - `supporting`: fresh safe supporting candidates after the focus set.
  - `checkFirst`: risky/check-first candidates with machine-readable reasons.
  - `brief`: a short deterministic human string suitable for CLI display.
  - `provenance`: action, actor, household, and correlation ids.
- Default safe item limit is 5 unless `limit` is provided; limit applies only to `focus + supporting`, not to check-first warnings.
- Default brief prioritizes use-soon focus items; if there are no primary/use-soon items but there are fresh supporting items, return `support_only` and make the brief say there is no urgent cook-first item.
- Risky/check-first items are never promoted into `focus` or `supporting`, even when `includeRisky=true`; the flag only controls whether unknown-freshness risky items are surfaced consistently with F9.
- CLI output is compact and operational, e.g.:
  - `Focus: salmon — use soon; expires 2026-05-08`
  - `Support: rice, carrots`
  - `Check first: spinach — low confidence, stale`
  - `No recipe generated; confirm check-first items before cooking.`
- The API/CLI must not emit named recipes, recipe instructions, meal plans, grocery suggestions, shopping lists, calorie/nutrition claims, health advice, or dietary/allergy guarantees.

## BDD-style acceptance scenarios

Scenario 1: cooking brief prioritizes use-soon focus ingredients
Given an authenticated actor with household context
And the household pantry contains active salmon expiring tomorrow, active rice with fresh status, and active carrots with fresh status
When the actor requests the pantry cooking brief
Then the result class is `ready`
And `focus` includes salmon before lower-urgency ingredients
And `supporting` includes rice and carrots in deterministic order
And `brief` tells the user to focus on salmon without naming a recipe or cooking instructions
And provenance is `pantry.cookable.brief` with actor, household, and correlation ids.

Scenario 2: fresh-only pantry produces support-only brief
Given an authenticated actor with household context
And the pantry has active rice and canned beans with fresh status but no use-soon items
When the actor requests the pantry cooking brief
Then the result class is `support_only`
And `focus` is empty
And `supporting` contains rice and canned beans
And the brief says there is no urgent cook-first item and these are safe support ingredients.

Scenario 3: check-first items remain separate from safe cooking input
Given an authenticated actor with household context
And the pantry contains active salmon that is use-soon, expired milk, and stale low-confidence spinach
When the actor requests the pantry cooking brief
Then salmon appears in `focus`
And milk and spinach appear only in `checkFirst` with reasons such as `expired`, `low_confidence`, or `stale`
And neither the API nor CLI presents check-first items as safe ingredients.

Scenario 4: no safe candidates is explicit and still useful
Given an authenticated actor with household context
And the pantry only contains expired milk and stale spinach
When the actor requests the pantry cooking brief
Then the result class is `no_safe_candidates`
And `focus` and `supporting` are empty
And `checkFirst` explains why each item needs inspection
And the CLI prints a no-safe-candidates message without suggesting groceries or recipes.

Scenario 5: empty pantry stays empty
Given an authenticated actor with household context
And the household pantry has no active items
When the actor requests the pantry cooking brief
Then the result class is `empty`
And `focus`, `supporting`, and `checkFirst` are empty
And the CLI says there are no active pantry items to brief.

Scenario 6: limit applies only to safe brief ingredients
Given an authenticated actor with household context
And the pantry contains one use-soon item, five fresh supporting items, and two risky check-first items
When the actor requests the pantry cooking brief with `limit=3`
Then only three total safe items appear across `focus` and `supporting`
And all eligible check-first warnings still appear separately
And ordering remains deterministic by F9 cookable priority.

Scenario 7: include-risky is explicit and does not promote unknown-freshness items
Given an authenticated actor with household context
And the pantry contains unknown-freshness tahini and fresh rice
When the actor requests the pantry cooking brief with `includeRisky=true`
Then rice appears in safe supporting input
And tahini appears only in `checkFirst` with reason `unknown_freshness`
And tahini is not included in focus or supporting.

Scenario 8: auth and household context fail closed before persistence
Given an anonymous actor or an authenticated actor without selected household context
When the actor requests the pantry cooking brief
Then the action returns the existing typed auth/household problem code pattern
And the persistence/query seam is not called.

Scenario 9: route and CLI preserve API-first boundaries
Given the API route is registered at `/pantry/cookable/brief`
When the user runs `fond pantry cookable brief --limit 3 --include-risky`
Then the CLI calls the API route over HTTP with `limit=3&includeRisky=true`
And the CLI does not import pantry/database business logic directly.

## Non-goals

- No LLM recipe generation.
- No named recipes, recipe package, recipe schema, recipe persistence, recipe search, or recipe feedback model.
- No grocery-list generation, shopping optimization, purchase flow, or missing-ingredient shopping suggestions.
- No cooking-session tracking, cook start/stop state, or serving decrement logic.
- No dietary/allergy validation gate, health/life-data work, nutrition/calorie claims, or medical advice.
- No partial quantity math or bulk consume/discard mutation.
- No DB schema changes, migrations, or new persistence model.
- No new architecture pattern, package taxonomy change, registry overhaul, sync model change, auth-provider change, production deployment, credential creation, external service use, or external publishing.

## Verification commands for implementer

Run from `/Users/clyde/dev/fond`.

Targeted RED/GREEN evidence expected:

- `bun test packages/pantry/tests/pantry-cookable-brief.test.ts --timeout 30000`
- `bun test apps/api/src/routes/pantry-cookable-brief-route.test.ts apps/cli/src/cli.test.ts --timeout 30000`
- `bun test packages/pantry/tests/pantry-cookable-list.test.ts packages/pantry/tests/pantry-cookable-explain.test.ts --timeout 30000`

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
- Confirmation that no production mutation/deploy, external service use, DB schema change, recipe generation, grocery generation, shopping suggestion, or cooking-session tracking occurred.
