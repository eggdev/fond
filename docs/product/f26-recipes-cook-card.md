# F26: Recipe cook card CLI/API slice

Date: 2026-05-07
Status: Selected for implementation tasking
Selector task: t_ecb59b5a
Parent review: t_5073b6ac
F25 spec: docs/product/f25-recipes-show.md
Downstream implementation task: t_d2c69f21
Downstream review task: t_dc34ecac

## Selected narrow slice

Add exactly one next food wedge: `fond recipes cook <name>`, backed by a read-only API route/action, so Brendan can turn a saved household recipe into a compact terminal cooking card without starting a cooking session, matching pantry inventory, generating groceries, or changing recipe persistence.

Intended command shape:

```bash
fond recipes cook "Soy-Garlic Salmon Bowl"
```

Preferred API shape for the narrow slice:

```http
GET /recipes/cook?name=Soy-Garlic%20Salmon%20Bowl
```

The exact route file/function names may follow repo convention, but the behavior should remain an exact-name, household-scoped read model over one saved recipe. Do not require Brendan to pass raw recipe IDs in F26 unless the implementer blocks with a concrete repo constraint; F24/F25 intentionally made recipes usable by human names.

## Product rationale

F23 made a recipe durable. F24 made saved recipes visible. F25 made one saved recipe readable in full. The next smallest daily-use improvement is a cooking-oriented view of that same saved recipe: ingredients as a prep checklist, steps as a numbered cook sequence, and a small reminder of what Fond is not doing yet.

This is smaller and safer than recipe editing, deletion, import, search, grocery generation, pantry-to-recipe matching, meal planning, timers, or persistent cooking sessions. It should reuse the F25 exact-name recipe lookup/read model and add only presentation semantics around already-saved recipe data. The product win is that Brendan can run one command at dinner time and get a terminal-first cooking card instead of mentally parsing generic recipe detail output.

## Existing repo facts that constrain the slice

- F25 review passed in t_5073b6ac after DB RED remediation. The reviewer found no blockers and confirmed `recipes.show` exact-name household lookup behavior and CLI/API/action tests are green.
- F25 added `packages/recipes/actions/recipes-show.ts`, `GET /recipes/show`, and `fond recipes show <name>`.
- Recipe persistence currently lives in `packages/database/queries/create-recipe.ts` and exposes `RecipePersistenceRow` with `id`, `householdId`, `name`, `description`, `ingredients`, `steps`, `source`, `createdAt`, and `updatedAt`.
- `findRecipeForHouseholdByName` exists and is household-scoped by selected household + normalized exact name.
- The CLI must remain a thin HTTP client over API routes. It must not import `@repo/database`, Drizzle, recipe actions, or persistence logic directly.
- The route must delegate to a `packages/recipes` action through existing API action seams. Do not put route-level database logic in the API app.
- No new schema is needed: F26 is a read-only transformation of existing recipe rows.

## Proposed behavior

### Action/API surface

Add only:

1. `recipes.cook`
   - Package action: likely `packages/recipes/actions/recipes-cook.ts`.
   - Contracts: narrow cook input/result contracts under `packages/recipes/contracts/`.
   - Input: exact recipe `name` string. Trim/collapse whitespace using the same effective normalization behavior as recipe create/show.
   - Auth semantics: require active authenticated actor + selected household context before persistence, matching F24/F25.
   - Persistence: lookup one recipe by selected household + normalized name using the same database seam as F25. It may reuse a local helper shared with `recipes.show` if that stays surgical; do not introduce a broader query abstraction.
   - Result: a single cook-card envelope with:
     - `recipe`: id, householdId, name, description if present, source, createdAt, updatedAt.
     - `prepChecklist`: ordered checklist items derived one-for-one from saved recipe ingredients; each item should include `position` and `text`.
     - `cookSteps`: ordered step cards derived one-for-one from saved recipe steps; each item should include `position` and `text`.
     - `summary`: compact text such as `3 prep items, 2 cooking steps`.
     - `deferredBecause`: explicit strings that state no pantry matching, grocery list, timers, session tracking, or recipe generation happened in this slice.
     - `provenance`: `{ actionName: "recipes.cook", actorId, householdId }`.
   - Missing recipe: return a typed not-found/domain problem (not an empty 200) without leaking whether other households have the same recipe name.

2. `GET /recipes/cook?name=<recipe-name>`
   - Parses exactly one non-blank `name` query value.
   - Delegates to `recipes.cook` via `executeApiAction` or the existing route action helper pattern.
   - Invalid missing/blank/duplicate name query returns the existing typed transport input problem pattern before action/persistence.
   - Successful response returns the cook-card envelope.

3. `fond recipes cook <name>`
   - Calls `GET /recipes/cook?name=<encoded name>` over HTTP using `FOND_API_BASE_URL`.
   - Renders compact terminal output:
     - first line: `Cook: <recipe name>`
     - optional description line if present
     - `Prep checklist:` section with ordered checkbox lines, e.g. `[ ] 1. salmon fillet`
     - `Cooking steps:` section with numbered lines, e.g. `1. Season salmon.`
     - a final short non-goal line, e.g. `No pantry matching, grocery list, timers, or session tracking yet.`
   - If not found, prints the typed problem through existing CLI error handling; it may add a friendly hint such as `Next: fond recipes list` if that fits current CLI conventions.
   - Does not require user/household IDs or raw recipe IDs.

## BDD-style acceptance scenarios

Scenario 1: cook renders a saved household recipe as a terminal cooking card
Given Brendan has bootstrapped `Eggers Household`
And he has created `Soy-Garlic Salmon Bowl` with description `Simple weeknight bowl for salmon, rice, and vegetables.`
And the recipe has ingredients `salmon fillet`, `cooked rice`, and `soy sauce`
And the recipe has steps `Season salmon.` and `Cook salmon and serve over rice.`
When he runs `fond recipes cook "Soy-Garlic Salmon Bowl"`
Then the CLI calls `GET /recipes/cook?name=Soy-Garlic%20Salmon%20Bowl` over HTTP
And the API resolves Brendan's active local session and selected household
And the CLI prints `Cook: Soy-Garlic Salmon Bowl`
And the CLI prints all 3 ingredients as ordered prep checklist items
And the CLI prints both steps as ordered cooking steps.

Scenario 2: cook is household-scoped and does not leak same-name recipes across households
Given `Soy-Garlic Salmon Bowl` exists in Brendan's selected household
And a same-name or different recipe exists in another household
When Brendan calls `GET /recipes/cook?name=Soy-Garlic%20Salmon%20Bowl`
Then the result is loaded only from Brendan's selected household
And no recipe data from the other household is returned.

Scenario 3: cook uses exact normalized name matching, not broad search or generation
Given Brendan has saved `Soy-Garlic Salmon Bowl`
When he runs `fond recipes cook "  Soy-Garlic   Salmon Bowl  "`
Then the API finds the saved recipe using the same trim/collapse/normalize semantics as recipe create/show
And the CLI renders the canonical saved name.
Given he runs `fond recipes cook "Salmon"`
Then the API returns a typed not-found/domain problem
And no fuzzy search, suggestions, recipe generation, or recipe import is performed.

Scenario 4: missing or blank name fails before persistence
Given Brendan runs `fond recipes cook` with no name
Then the CLI returns a usage/input error before calling the API.
Given the API receives `GET /recipes/cook` or `GET /recipes/cook?name=`
Then it returns a typed transport input problem before calling `recipes.cook` or persistence.

Scenario 5: cook fails closed without auth or household context
Given an anonymous request or an authenticated actor without selected household context
When the actor calls `GET /recipes/cook?name=Soy-Garlic%20Salmon%20Bowl`
Then the action returns the existing typed auth/household problem code pattern
And recipe persistence is not called
And no recipe data is returned.

Scenario 6: scope stays read-only, API-backed, and non-architectural
Given any F26 code path
When it crosses a domain/runtime boundary
Then the CLI uses HTTP API routes instead of importing database queries or domain/action logic directly
And the route delegates through the recipe action seam instead of reading the database directly
And the implementation does not add schema migrations
And the implementation does not add recipe edit/delete/import/search, pantry matching, grocery generation, shopping lists, purchases, meal planning, timers, cooking-session tracking, recipe generation, nutrition/health/life-data, production auth, external services, deployment, or architecture/package-taxonomy rewrites.

## Implementation files/areas to inspect or change

Run from `/Users/clyde/dev/fond` and keep changes surgical.

Likely add/change:

- `docs/product/f26-recipes-cook-card.md` only if implementer needs to append implementation evidence; otherwise leave selector spec unchanged.
- `packages/recipes/contracts/recipes-cook-input.ts`
- `packages/recipes/contracts/recipes-cook-result.ts`
- `packages/recipes/actions/recipes-cook.ts`
- `packages/recipes/tests/recipes-cook.test.ts`
- `apps/api/src/routes/recipes-cook-route.ts`
- `apps/api/src/routes/recipes-cook-route.test.ts`
- `apps/api/src/routes/routes.ts` for route registration only.
- `apps/cli/src/cli.ts`
- `apps/cli/src/cli.test.ts`

Possibly change only if needed:

- `packages/recipes/actions/recipes-show.ts` if a tiny shared recipe lookup formatter removes duplication without broadening architecture.
- `packages/database/queries/create-recipe.ts` only if F25's reviewed lookup seam is missing or defective; this should not be necessary.
- `packages/database/setup-recipes.integration.test.ts` only if the database seam changes; otherwise cite F25 DB evidence and do not add DB work.

Do not touch unrelated pantry cooking slices, setup bootstrap semantics, architecture docs, deployment config, production credentials, external services, or existing F23-F25 behavior except where tests prove a direct regression.

## RED/GREEN test plan and required evidence

Required RED evidence before implementation:

- A failing `packages/recipes` action test proving `recipes.cook` requires auth + household context, normalizes exact names, returns a cook-card envelope with one prep checklist item per ingredient and one cook step per saved step, returns typed not-found for missing household recipe, includes explicit `deferredBecause` non-goal lines, and calls persistence only after validation/auth.
- A failing API route test proving `GET /recipes/cook?name=<name>` parses one required name, rejects missing/blank/duplicate names before action, delegates to `recipes.cook`, maps action errors, and returns the cook-card envelope.
- A failing CLI test proving `fond recipes cook <name>` calls the API over HTTP, URL-encodes the name, renders description/prep checklist/cooking steps/non-goal line, handles missing CLI argument, and does not import database/action logic.
- If any database query seam changes are made, a failing real Postgres/database integration test must prove the intended household-scoped exact normalized-name behavior before implementation. If no database changes are made, document that F25's reviewed `findRecipeForHouseholdByName` seam was reused.

Expected targeted GREEN commands:

```bash
bun test packages/recipes/tests/recipes-cook.test.ts --timeout 30000
bun test apps/api/src/routes/recipes-cook-route.test.ts --timeout 30000
bun test apps/cli/src/cli.test.ts --timeout 30000
bun test packages/recipes/tests/recipes-show.test.ts --timeout 30000
bun test apps/api/src/routes/recipes-show-route.test.ts --timeout 30000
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
FOND_API_BASE_URL=http://127.0.0.1:3000 bun apps/cli/src/main.ts recipes cook "Soy-Garlic Salmon Bowl"
```

The smoke may use an isolated migrated local Postgres helper like F23-F25 did. It must still prove CLI -> API -> local Postgres, not direct SQL and not mocked fetch-only CLI validation.

## Explicit non-goals and forbidden scope

- No recipe edit, delete, import, full-text search, fuzzy search, suggestions, tags, categories, photos, source URL parsing, servings, timers, nutrition, dietary/allergy claims, or LLM recipe generation.
- No pantry matching, pantry decrement/use, grocery generation, persistent shopping list, purchases, store integration, meal planning, cooking-session tracking, recommendation engine, or automation.
- No hosted auth, OAuth/provider signup, passwords, invite flows, mobile/web onboarding, family sharing, billing, external account linking, or production auth migration.
- No production deployment, Cloudflare mutation, Supabase SDK/local Supabase, external service mutation, credential creation, email sending, publishing, data export, or destructive cleanup.
- No health/life-data/accountability behavior.
- No architecture/package-taxonomy rewrite. Add only the minimum files matching current package/action/API/CLI conventions.
- No schema migration. If a migration appears necessary, block or document the exact defect and keep F26 from proceeding until Brendan approves the architecture/scope change.

## Review gate

The reviewer must block if any of these are missing:

- BDD-to-test mapping for every scenario above.
- Honest RED-before-GREEN evidence for action/API/CLI behavior and any DB seam change.
- Smoke proof through local API and isolated/local Postgres.
- Proof that CLI remains API-backed and does not import database/action logic.
- Proof that route logic delegates to `recipes.cook` and does not read the database directly.
- Proof that no schema migration, persistence change, pantry matching, grocery generation, timers, session tracking, or forbidden scope was added.
