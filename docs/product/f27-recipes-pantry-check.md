# F27: Recipe pantry check CLI/API slice

Date: 2026-05-07
Status: Selected for implementation tasking
Selector task: t_9f354142
Parent review: t_dc34ecac
F26 spec: docs/product/f26-recipes-cook-card.md
Downstream implementation task: t_e7666978
Downstream review task: t_e1762647

## Selected narrow slice

Add exactly one next food wedge: `fond recipes check <name>`, backed by a read-only API route/action, so Brendan can compare a saved household recipe against current active household pantry contents and see a compact "have / missing" card before cooking.

Intended command shape:

```bash
fond recipes check "Soy-Garlic Salmon Bowl"
```

Preferred API shape for the narrow slice:

```http
GET /recipes/check?name=Soy-Garlic%20Salmon%20Bowl
```

The behavior must remain deterministic, household-scoped, read-only, and exact-match only. F27 is not grocery generation and not recipe intelligence. It should answer: "for this saved recipe's ingredient strings, which ones exactly match active pantry item names in the selected household, and which do not?"

## Product rationale

F23 made a recipe durable. F24 made saved recipes visible. F25 made one saved recipe readable in full. F26 made one saved recipe usable as a terminal cooking card. The next smallest useful bridge between recipes, pantry, and eventual groceries is an inventory coverage check for one saved recipe.

This is smaller and safer than grocery-list persistence, shopping recommendations, fuzzy ingredient parsing, recipe editing, meal planning, pantry decrement/use, or cooking-session tracking. It reuses the existing recipe exact-name lookup and existing active pantry contents query without adding schema, architecture, external services, or production behavior. The product win is a concrete pre-cook decision: Brendan can see whether dinner is ready from pantry state or which recipe ingredient strings are absent, without Fond telling him what to buy or mutating anything.

## Existing repo facts that constrain the slice

- F26 review passed in t_dc34ecac. The reviewer found no blockers and confirmed `fond recipes cook <name>` is API-backed, read-only, household-scoped, and covered by action/API/CLI tests plus local API/Postgres smoke evidence.
- F26 added `packages/recipes/actions/recipes-cook.ts`, `GET /recipes/cook`, and `fond recipes cook <name>` over the F25 exact-name recipe lookup seam.
- Recipe persistence currently exposes `findRecipeForHouseholdByName` in `packages/database/queries/create-recipe.ts` with household-scoped normalized exact-name lookup.
- Active pantry contents are available through `packages/database/queries/list-pantry-contents.ts`, which returns non-removed household pantry item rows including `name`, `normalizedName`, `quantityEstimate`, `confidence`, and freshness timestamps.
- Pantry item normalized identity is simple trim/lower/collapse whitespace semantics via current pantry/domain/database paths. F27 should use the existing persisted pantry `normalizedName` and the same recipe-name lookup normalization; it must not introduce fuzzy ingredient parsing.
- The CLI must remain a thin HTTP client over API routes. It must not import `@repo/database`, Drizzle, recipe actions, pantry actions, or persistence logic directly.
- The route must delegate to a package action through existing API action seams. Do not put route-level database logic in the API app.
- No new schema is needed: F27 is a read-only comparison of existing recipe rows and active pantry item rows.

## Proposed behavior

### Action/API surface

Add only:

1. `recipes.check`
   - Package action: likely `packages/recipes/actions/recipes-check.ts`.
   - Contracts: narrow check input/result contracts under `packages/recipes/contracts/`.
   - Input: exact recipe `name` string. Trim/collapse whitespace using the same effective normalization behavior as recipe show/cook.
   - Auth semantics: require active authenticated actor + selected household context before persistence, matching F24-F26.
   - Persistence: load one recipe by selected household + normalized exact name using `findRecipeForHouseholdByName`; load active pantry contents for the same selected household using `listPantryContents` or a tiny equivalent query seam only if needed.
   - Matching rule: for each saved recipe ingredient string, clean and normalize that ingredient string exactly the same way pantry item names are normalized, then compare only against active pantry row `normalizedName` values from the same household.
   - Duplicate recipe ingredient strings should remain visible as separate ordered checklist rows, but may point to the same pantry match.
   - Result: a single recipe pantry-check envelope with:
     - `recipe`: id, householdId, name, description if present, source, createdAt, updatedAt.
     - `ingredients`: ordered rows, each with `position`, `text`, `status` (`in_pantry` or `missing`), and optional `matchedPantryItem` containing id, name, quantityEstimate, confidence, estimatedExpirationAt when matched.
     - `summary`: counts such as `2 in pantry, 1 missing`.
     - `coverage`: `{ ingredientCount, inPantryCount, missingCount }`.
     - `deferredBecause`: explicit strings that state no grocery list, purchase suggestion, pantry decrement/use, fuzzy parsing, recipe generation, timers, or cooking-session tracking happened in this slice.
     - `provenance`: `{ actionName: "recipes.check", actorId, householdId }`.
   - Missing recipe: return a typed not-found/domain problem (not an empty 200) without leaking whether other households have the same recipe name.
   - Empty recipe ingredients: return a successful empty coverage card with zero counts and a summary that no saved ingredient strings were available to check.

2. `GET /recipes/check?name=<recipe-name>`
   - Parses exactly one non-blank `name` query value.
   - Delegates to `recipes.check` via `executeApiAction` or the existing route action helper pattern.
   - Invalid missing/blank/duplicate name query returns the existing typed transport input problem pattern before action/persistence.
   - Successful response returns the pantry-check envelope.

3. `fond recipes check <name>`
   - Calls `GET /recipes/check?name=<encoded name>` over HTTP using `FOND_API_BASE_URL`.
   - Renders compact terminal output:
     - first line: `Recipe check: <recipe name>`
     - summary line: `<N> in pantry, <M> missing`
     - `In pantry:` section with ordered checked lines, e.g. `[x] 1. salmon fillet — pantry: salmon fillet (some)`
     - `Missing from pantry:` section with ordered unchecked lines, e.g. `[ ] 3. soy sauce`
     - if all ingredients are matched, print `No missing saved ingredient strings.`
     - final non-goal line, e.g. `No grocery list, shopping suggestion, pantry decrement, or fuzzy ingredient parsing yet.`
   - If not found, prints the typed problem through existing CLI error handling; it may add a friendly hint such as `Next: fond recipes list` if that fits current CLI conventions.
   - Does not require user/household IDs or raw recipe IDs.

## BDD-style acceptance scenarios

Scenario 1: check renders exact pantry coverage for a saved household recipe
Given Brendan has bootstrapped `Eggers Household`
And he has active pantry items named `salmon fillet` and `cooked rice`
And he has created `Soy-Garlic Salmon Bowl` with ingredients `salmon fillet`, `cooked rice`, and `soy sauce`
When he runs `fond recipes check "Soy-Garlic Salmon Bowl"`
Then the CLI calls `GET /recipes/check?name=Soy-Garlic%20Salmon%20Bowl` over HTTP
And the API resolves Brendan's active local session and selected household
And the CLI prints `Recipe check: Soy-Garlic Salmon Bowl`
And the CLI prints `2 in pantry, 1 missing`
And the CLI prints `salmon fillet` and `cooked rice` under `In pantry`
And the CLI prints `soy sauce` under `Missing from pantry`.

Scenario 2: check is household-scoped for both recipe and pantry rows
Given `Soy-Garlic Salmon Bowl` exists in Brendan's selected household
And active pantry item `soy sauce` exists only in another household
When Brendan calls `GET /recipes/check?name=Soy-Garlic%20Salmon%20Bowl`
Then the recipe is loaded only from Brendan's selected household
And pantry matches are loaded only from Brendan's selected household
And `soy sauce` is reported missing for Brendan's selected household
And no recipe or pantry data from the other household is returned.

Scenario 3: check uses exact normalized ingredient-name matching, not fuzzy search or generation
Given Brendan has saved recipe ingredient `soy sauce`
And his active pantry contains `soy sauce`
When he runs `fond recipes check "  Soy-Garlic   Salmon Bowl  "`
Then the API finds the saved recipe using the same trim/collapse/normalize semantics as recipe show/cook
And the ingredient `soy sauce` is marked `in_pantry`.
Given his active pantry contains only `low sodium soy sauce`
When he runs the same check
Then the ingredient `soy sauce` is marked `missing`
And no fuzzy search, substitution suggestion, recipe generation, grocery generation, or shopping advice is performed.

Scenario 4: missing or blank name fails before persistence
Given Brendan runs `fond recipes check` with no name
Then the CLI returns a usage/input error before calling the API.
Given the API receives `GET /recipes/check` or `GET /recipes/check?name=`
Then it returns a typed transport input problem before calling `recipes.check` or persistence.

Scenario 5: check fails closed without auth or household context
Given an anonymous request or an authenticated actor without selected household context
When the actor calls `GET /recipes/check?name=Soy-Garlic%20Salmon%20Bowl`
Then the action returns the existing typed auth/household problem code pattern
And recipe persistence is not called
And pantry persistence is not called
And no recipe or pantry data is returned.

Scenario 6: empty ingredient recipes produce an empty coverage card, not invented groceries
Given Brendan has saved `Salt Water` with no ingredient strings
When he runs `fond recipes check "Salt Water"`
Then the command succeeds with zero ingredient coverage counts
And the CLI says there are no saved ingredient strings to check
And no pantry matching, grocery suggestion, recipe generation, or shopping advice is invented.

Scenario 7: scope stays read-only, API-backed, and non-architectural
Given any F27 code path
When it crosses a domain/runtime boundary
Then the CLI uses HTTP API routes instead of importing database queries or domain/action logic directly
And the route delegates through the recipe action seam instead of reading the database directly
And the implementation does not add schema migrations
And the implementation does not add grocery persistence, shopping lists, purchases, pantry decrement/use, fuzzy matching, ingredient parsing, substitutions, recipe edit/delete/import/search, meal planning, timers, cooking-session tracking, recipe generation, nutrition/health/life-data, production auth, external services, deployment, or architecture/package-taxonomy rewrites.

## Implementation files/areas to inspect or change

Run from `/Users/clyde/dev/fond` and keep changes surgical.

Likely add/change:

- `docs/product/f27-recipes-pantry-check.md` only if implementer needs to append implementation evidence; otherwise leave selector spec unchanged.
- `packages/recipes/contracts/recipes-check-input.ts`
- `packages/recipes/contracts/recipes-check-result.ts`
- `packages/recipes/actions/recipes-check.ts`
- `packages/recipes/tests/recipes-check.test.ts`
- `apps/api/src/routes/recipes-check-route.ts`
- `apps/api/src/routes/recipes-check-route.test.ts`
- `apps/api/src/routes/routes.ts` for route registration only.
- `apps/cli/src/cli.ts`
- `apps/cli/src/cli.test.ts`

Possibly change only if needed:

- `packages/database/queries/list-pantry-contents.ts` only if an existing active household pantry listing defect prevents exact household-scoped matching. This should not be necessary.
- `packages/database/setup-recipes.integration.test.ts` or `packages/database/pantry.integration.test.ts` only if a database seam changes. If no database changes are made, cite F25/F26 recipe lookup evidence and existing pantry list integration evidence instead of adding DB work.

Do not touch unrelated pantry cooking slices, setup bootstrap semantics, grocery schema, architecture docs, deployment config, production credentials, external services, or existing F23-F26 behavior except where tests prove a direct regression.

## RED/GREEN test plan and required evidence

Required RED evidence before implementation:

- A failing `packages/recipes` action test proving `recipes.check` requires auth + household context, normalizes exact recipe names, loads recipe and active pantry rows for the same household, exact-matches ingredient strings to active pantry normalized names, returns ordered `in_pantry` and `missing` rows plus coverage counts, returns typed not-found for missing household recipe, handles empty ingredient arrays, includes explicit `deferredBecause` non-goal lines, and calls persistence only after validation/auth.
- A failing API route test proving `GET /recipes/check?name=<name>` parses one required name, rejects missing/blank/duplicate names before action, delegates to `recipes.check`, maps action errors, and returns the pantry-check envelope.
- A failing CLI test proving `fond recipes check <name>` calls the API over HTTP, URL-encodes the name, renders the summary, `In pantry`, `Missing from pantry`, empty-ingredient message, non-goal line, missing CLI argument handling, and does not import database/action logic.
- If any database query seam changes are made, a failing real Postgres/database integration test must prove the intended household-scoped active pantry + exact recipe lookup behavior before implementation. If no database changes are made, document that F25/F26 recipe lookup and existing pantry contents seams were reused.

Expected targeted GREEN commands:

```bash
bun test packages/recipes/tests/recipes-check.test.ts --timeout 30000
bun test apps/api/src/routes/recipes-check-route.test.ts --timeout 30000
bun test apps/cli/src/cli.test.ts --timeout 30000
bun test packages/recipes/tests/recipes-cook.test.ts --timeout 30000
bun test apps/api/src/routes/recipes-cook-route.test.ts --timeout 30000
bun test packages/recipes/tests/recipes-show.test.ts --timeout 30000
bun test apps/api/src/routes/recipes-show-route.test.ts --timeout 30000
bun test packages/database/setup-recipes.integration.test.ts --timeout 30000
bun test packages/database/pantry.integration.test.ts --timeout 30000
bun run enforce:db-boundaries
bun run enforce:no-db-mocks
bun run enforce:no-focused-tests
./bin/nx run @repo/recipes:typecheck --skip-nx-cache
./bin/nx run @repo/api:typecheck --skip-nx-cache
./bin/nx run @repo/cli:typecheck --skip-nx-cache
bun run db:check
git diff --check
```

Expected repo-level GREEN before handoff, unless the implementer documents a concrete local blocker:

```bash
bun run check
```

Required smoke evidence after GREEN:

```bash
bun run db:migrate
FOND_API_ALLOW_LOCAL_DEV_AUTH=1 DATABASE_URL="$DATABASE_URL" bun run dev:api
FOND_API_BASE_URL=http://127.0.0.1:3000 bun apps/cli/src/main.ts setup bootstrap --user-email brendan@eggers.dev --user-name "Brendan Eggers" --household "Eggers Household" --pantry "Home Pantry"
FOND_API_BASE_URL=http://127.0.0.1:3000 bun apps/cli/src/main.ts pantry add "salmon fillet" --quantity some
FOND_API_BASE_URL=http://127.0.0.1:3000 bun apps/cli/src/main.ts pantry add "cooked rice" --quantity some
FOND_API_BASE_URL=http://127.0.0.1:3000 bun apps/cli/src/main.ts recipes create "Soy-Garlic Salmon Bowl" --description "Simple weeknight bowl for salmon, rice, and vegetables." --ingredient "salmon fillet" --ingredient "cooked rice" --ingredient "soy sauce" --step "Season salmon." --step "Cook salmon and serve over rice."
FOND_API_BASE_URL=http://127.0.0.1:3000 bun apps/cli/src/main.ts recipes list
FOND_API_BASE_URL=http://127.0.0.1:3000 bun apps/cli/src/main.ts recipes cook "Soy-Garlic Salmon Bowl"
FOND_API_BASE_URL=http://127.0.0.1:3000 bun apps/cli/src/main.ts recipes check "Soy-Garlic Salmon Bowl"
```

The smoke may use an isolated migrated local Postgres helper like F23-F26 did. It must still prove CLI -> API -> local Postgres, not direct SQL and not mocked fetch-only CLI validation.

## Explicit non-goals and forbidden scope

- No persistent grocery list, grocery generation, shopping recommendation, purchase flow, store integration, shopping optimization, or external purchasing.
- No pantry decrement/use, pantry mutation, cooking-session tracking, timers, serving consumption, or inventory reservation.
- No fuzzy ingredient parsing, substitutions, recipe search, suggestions, tags, categories, photos, source URL parsing, servings, nutrition, dietary/allergy claims, or LLM recipe generation.
- No recipe edit, delete, import, full-text search, meal planning, recommendation engine, or automation.
- No hosted auth, OAuth/provider signup, passwords, invite flows, mobile/web onboarding, family sharing, billing, external account linking, or production auth migration.
- No production deployment, Cloudflare mutation, Supabase SDK/local Supabase, external service mutation, credential creation, email sending, publishing, data export, or destructive cleanup.
- No health/life-data/accountability behavior.
- No architecture/package-taxonomy rewrite. Add only the minimum files matching current package/action/API/CLI conventions.
- No schema migration. If a migration appears necessary, block or document the exact defect and keep F27 from proceeding until Brendan approves the architecture/scope change.

## Review gate

The reviewer must block if any of these are missing:

- BDD-to-test mapping for every scenario above.
- Honest RED-before-GREEN evidence for action/API/CLI behavior and any DB seam change.
- Smoke proof through local API and isolated/local Postgres.
- Proof that CLI remains API-backed and does not import database/action logic.
- Proof that route logic delegates to `recipes.check` and does not read the database directly.
- Proof that matching is exact normalized ingredient string to active pantry item normalized name only.
- Proof that no schema migration, grocery persistence/generation, shopping suggestion, pantry mutation/decrement, fuzzy matching/parsing, timers, session tracking, or forbidden scope was added.
