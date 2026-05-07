# F25: Recipe show CLI/API slice

Date: 2026-05-07
Status: Selected for implementation tasking
Selector task: t_1f9c6300
Parent review: t_504260fa
F24 spec: docs/product/f24-recipes-list.md
Downstream implementation task: t_dd4a5617
Downstream review task: t_e052c19c

## Selected narrow slice

Add exactly one next food wedge: `fond recipes show <name>`, backed by a read-only API route/action, so Brendan can re-open the full ingredients and steps for a saved household recipe after `fond recipes list` proves that the recipe exists.

Intended command shape:

```bash
fond recipes show "Soy-Garlic Salmon Bowl"
```

Preferred API shape for the narrow slice:

```http
GET /recipes/show?name=Soy-Garlic%20Salmon%20Bowl
```

The exact route file/function names may follow repo convention, but the behavior should remain an exact-name, household-scoped detail lookup. Do not require Brendan to pass raw recipe IDs in F25 unless the implementer blocks with a concrete repo constraint; F24 list intentionally renders compact human labels, and requiring IDs would make the first detail surface less useful as a CLI habit.

## Product rationale

F23 made a recipe durable. F24 made saved recipes visible. The next smallest valuable step is opening one saved recipe to see the actual ingredient and step text Brendan entered, without introducing edit/delete/import/search/grocery/cooking-session behavior.

This is smaller and safer than recipe editing, grocery generation, meal planning, recipe search, pantry-to-recipe matching, or cooking execution because it is read-only and can reuse the F23 recipe persistence model plus F24 action/API/CLI conventions. It closes the obvious product gap after list: a recipe library where the list shows only counts is still not enough to cook from or validate saved content.

## Existing repo facts that constrain the slice

- F24 recipes list passed review in t_504260fa and added `packages/recipes/actions/recipes-list.ts`, `GET /recipes`, and `fond recipes list`.
- Recipe persistence currently lives in `packages/database/queries/create-recipe.ts` and exposes `RecipePersistenceRow` with `id`, `householdId`, `name`, `normalizedName`, `description`, `ingredients`, `steps`, `source`, `createdAt`, and `updatedAt`.
- `createRecipe` already normalizes recipe names and enforces household-scoped uniqueness by `(household_id, normalized_name)` behavior. F25 should use that same normalization path instead of adding fuzzy search.
- `listRecipesForHousehold` exists and is household-scoped/newest-first; F25 may add a narrow `findRecipeForHouseholdByName`/`getRecipeForHouseholdByName` seam in the same query module if needed.
- The CLI must remain a thin HTTP client over API routes. It must not import `@repo/database`, Drizzle, recipe actions, or persistence logic directly.
- The route must delegate to a `packages/recipes` action through existing API action seams. Do not put route-level database logic in the API app.

## Proposed behavior

### Action/API surface

Add only:

1. `recipes.show`
   - Package action: likely `packages/recipes/actions/recipes-show.ts`.
   - Contracts: narrow show input/result contracts under `packages/recipes/contracts/`.
   - Input: exact recipe `name` string. Trim/collapse whitespace using the same effective normalization behavior as recipe create.
   - Auth semantics: require active authenticated actor + selected household context before persistence, matching F23/F24.
   - Persistence: lookup one recipe by selected household + normalized name.
   - Result: a single recipe detail envelope with id, householdId, name, description, ordered ingredients, ordered steps, source, createdAt, updatedAt if available, and provenance `{ actionName: "recipes.show", actorId, householdId }`.
   - Missing recipe: return a typed not-found/domain problem (not an empty 200) without leaking whether other households have the same recipe name.

2. `GET /recipes/show?name=<recipe-name>`
   - Parses exactly one non-blank `name` query value.
   - Delegates to `recipes.show` via `executeApiAction` or the existing route action helper pattern.
   - Invalid missing/blank/duplicate name query returns the existing typed transport input problem pattern before action/persistence.
   - Successful response returns the recipe detail envelope.

3. `fond recipes show <name>`
   - Calls `GET /recipes/show?name=<encoded name>` over HTTP using `FOND_API_BASE_URL`.
   - Renders compact terminal output:
     - first line: recipe name
     - optional description line if present
     - ingredients section with ordered bullet lines
     - steps section with numbered lines
   - If not found, prints the typed problem through existing CLI error handling; it may add a friendly hint such as `Next: fond recipes list` if that fits current CLI conventions.
   - Does not require user/household IDs or raw recipe IDs.

## BDD-style acceptance scenarios

Scenario 1: show renders a saved household recipe's full details
Given Brendan has bootstrapped `Eggers Household`
And he has created `Soy-Garlic Salmon Bowl` with description `Simple weeknight bowl for salmon, rice, and vegetables.`
And the recipe has ingredients `salmon fillet`, `cooked rice`, and `soy sauce`
And the recipe has steps `Season salmon.` and `Cook salmon and serve over rice.`
When he runs `fond recipes show "Soy-Garlic Salmon Bowl"`
Then the CLI calls `GET /recipes/show?name=Soy-Garlic%20Salmon%20Bowl` over HTTP
And the API resolves Brendan's active local session and selected household
And the CLI prints the recipe name, description, all 3 ingredients in order, and both steps in order.

Scenario 2: show is household-scoped and does not leak same-name recipes across households
Given `Soy-Garlic Salmon Bowl` exists in Brendan's selected household
And a same-name or different recipe exists in another household
When Brendan calls `GET /recipes/show?name=Soy-Garlic%20Salmon%20Bowl`
Then the result is loaded only from Brendan's selected household
And no recipe data from the other household is returned.

Scenario 3: show uses exact normalized name matching, not broad search
Given Brendan has saved `Soy-Garlic Salmon Bowl`
When he runs `fond recipes show "  Soy-Garlic   Salmon Bowl  "`
Then the API finds the saved recipe using the same trim/collapse/normalize semantics as recipe create
And the CLI renders the canonical saved name.
Given he runs `fond recipes show "Salmon"`
Then the API returns a typed not-found/domain problem
And no fuzzy search, suggestions, or recipe generation are performed.

Scenario 4: missing or blank name fails before persistence
Given Brendan runs `fond recipes show` with no name
Then the CLI returns a usage/input error before calling the API.
Given the API receives `GET /recipes/show` or `GET /recipes/show?name=`
Then it returns a typed transport input problem before calling `recipes.show` or persistence.

Scenario 5: show fails closed without auth or household context
Given an anonymous request or an authenticated actor without selected household context
When the actor calls `GET /recipes/show?name=Soy-Garlic%20Salmon%20Bowl`
Then the action returns the existing typed auth/household problem code pattern
And recipe persistence is not called
And no recipe data is returned.

Scenario 6: scope stays read-only, API-backed, and non-architectural
Given any F25 code path
When it crosses a domain/runtime boundary
Then the CLI uses HTTP API routes instead of importing database queries or domain/action logic directly
And the route delegates through the recipe action seam instead of reading the database directly
And the implementation does not add schema migrations unless a test proves F23's recipe rows cannot support exact-name detail lookup
And the implementation does not add recipe edit/delete/import/search, pantry matching, grocery generation, shopping lists, meal planning, recipe generation, nutrition/health/life-data, production auth, external services, deployment, or architecture/package-taxonomy rewrites.

## Implementation files/areas to inspect or change

Run from `/Users/clyde/dev/fond` and keep changes surgical.

Likely add/change:

- `docs/product/f25-recipes-show.md` only if implementer needs to append implementation evidence; otherwise leave selector spec unchanged.
- `packages/database/queries/create-recipe.ts` to add a narrow household + normalized-name lookup seam, if no suitable lookup already exists.
- `packages/database/setup-recipes.integration.test.ts` or a new focused database integration test only if the DB seam changes.
- `packages/recipes/contracts/recipes-show-input.ts`
- `packages/recipes/contracts/recipes-show-result.ts`
- `packages/recipes/actions/recipes-show.ts`
- `packages/recipes/tests/recipes-show.test.ts`
- `apps/api/src/routes/recipes-show-route.ts`
- `apps/api/src/routes/recipes-show-route.test.ts`
- `apps/api/src/routes/routes.ts` for route registration only.
- `apps/cli/src/cli.ts`
- `apps/cli/src/cli.test.ts`

Do not touch unrelated pantry cooking slices, setup bootstrap semantics, architecture docs, deployment config, production credentials, external services, or existing F23/F24 behavior except where tests prove a direct regression.

## RED/GREEN test plan and required evidence

Required RED evidence before implementation:

- A failing `packages/recipes` action test proving `recipes.show` requires auth + household context, normalizes exact names, returns full ordered ingredients/steps, returns typed not-found for missing household recipe, and calls persistence only after validation/auth.
- A failing API route test proving `GET /recipes/show?name=<name>` parses one required name, rejects missing/blank/duplicate names before action, delegates to `recipes.show`, maps action errors, and returns the detail envelope.
- A failing CLI test proving `fond recipes show <name>` calls the API over HTTP, URL-encodes the name, renders description/ingredients/steps, handles missing CLI argument, and does not import database/action logic.
- If a database query seam is added, a failing real Postgres/database integration test proving household-scoped exact normalized name lookup and cross-household isolation before the seam is implemented.

Expected targeted GREEN commands:

```bash
bun test packages/recipes/tests/recipes-show.test.ts --timeout 30000
bun test apps/api/src/routes/recipes-show-route.test.ts --timeout 30000
bun test apps/cli/src/cli.test.ts --timeout 30000
bun test packages/database/setup-recipes.integration.test.ts --timeout 30000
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
FOND_API_BASE_URL=http://127.0.0.1:3000 bun apps/cli/src/main.ts recipes create "Soy-Garlic Salmon Bowl" --description "Simple weeknight bowl for salmon, rice, and vegetables." --ingredient "salmon fillet" --ingredient "cooked rice" --ingredient "soy sauce" --step "Season salmon." --step "Cook salmon and serve over rice."
FOND_API_BASE_URL=http://127.0.0.1:3000 bun apps/cli/src/main.ts recipes list
FOND_API_BASE_URL=http://127.0.0.1:3000 bun apps/cli/src/main.ts recipes show "Soy-Garlic Salmon Bowl"
```

The smoke may use an isolated migrated local Postgres helper like F23/F24 did. It must still prove CLI -> API -> local Postgres, not direct SQL and not mocked fetch-only CLI validation.

## Explicit non-goals and forbidden scope

- No recipe edit, delete, import, full-text search, fuzzy search, suggestions, tags, categories, photos, source URL parsing, servings, timers, nutrition, dietary/allergy claims, or LLM recipe generation.
- No grocery generation, shopping list, purchases, store integration, meal planning, pantry-to-recipe matching, cooking-session tracking, or recommendation engine.
- No hosted auth, OAuth/provider signup, passwords, invite flows, mobile/web onboarding, family sharing, billing, external account linking, or production auth migration.
- No production deployment, Cloudflare mutation, Supabase SDK/local Supabase, external service mutation, credential creation, email sending, publishing, data export, or destructive cleanup.
- No health/life-data/accountability behavior.
- No architecture/package-taxonomy rewrite. Add only the minimum files matching current package/action/API/CLI conventions.
- No schema migration unless tests reveal F23's recipe schema cannot support exact-name detail lookup. If a migration is needed, block or document the exact defect and keep it surgical.

## Review gate

The reviewer must block if any of these are missing:

- BDD-to-test mapping for every scenario above.
- Honest RED-before-GREEN evidence for action/API/CLI behavior and any DB seam change.
- Smoke proof through local API and isolated/local Postgres.
- Proof that CLI remains API-backed and does not import database/action logic.
- Proof that route logic delegates to `recipes.show` and does not read the database directly.
- Proof that no forbidden scope was added.
