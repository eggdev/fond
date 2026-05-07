# F24: Recipes list CLI/API slice

Date: 2026-05-07
Status: Selected for implementation tasking
Selector task: t_86203183
Parent review: t_5c7296ef
F23 spec/evidence: docs/product/f23-local-bootstrap-recipe-interaction.md, docs/product/f23-implementation-evidence.md
Downstream implementation task: t_6e8793ab
Downstream review task: t_504260fa

## Selected narrow slice

Add exactly one next food wedge: `fond recipes list`, backed by `GET /recipes`, to show Brendan the saved household recipes created by F23.

This is intentionally smaller than recipe detail/edit/delete/import/search, grocery generation, meal planning, or cooking-session behavior. F23 already created durable local user/household/pantry/recipe state and includes a database query helper that can list recipes for a household. F24 should expose that state through the same CLI -> API -> local Postgres product path instead of leaving recipe proof buried inside `setup status`.

Intended command shape:

```bash
fond recipes list
fond recipes list --limit 5
```

## Product rationale

F23 proved that Brendan can bootstrap local Fond state and save a structured recipe. The next useful daily wedge is being able to see saved recipes again without remembering raw IDs or relying on setup/status output. A saved recipe that cannot be listed feels like a write-only demo; `recipes list` turns F23 into a persistent kitchen surface while preserving the narrow MVP scope.

This is the smallest honest F24 because:

- No lower-numbered food-wedge gap remains from F15-F23 that is safer or more valuable than exposing saved recipes.
- F23 explicitly left `recipes list` optional; implementation evidence shows only `setup status` proves latest recipe state.
- The existing F23 database seam already has `listRecipesForHousehold`, so this should be a thin action/API/CLI slice, not a schema or architecture slice.

## Existing repo facts that constrain the slice

- F23 is present in `/Users/clyde/dev/fond` as uncommitted main-branch work reviewed by t_5c7296ef.
- `packages/database/queries/create-recipe.ts` already exports `listRecipesForHousehold(db, householdId)` ordered by newest created recipe first.
- `packages/recipes/` currently has create-only action/contracts/tests; no list action/contract/test exists yet.
- `apps/api/src/routes/routes.ts` registers `recipesCreateRoute`; no `recipesListRoute` exists yet.
- `apps/cli/src/cli.ts` documents `fond recipes create` but not `fond recipes list`.
- `setup status` currently shows up to 5 latest recipes, but it is a setup-context command, not the recipe library surface.
- CLI commands must remain thin HTTP clients over API routes; they must not import database queries or domain write logic directly.

## Proposed behavior

### Action/API surface

Add only:

1. `recipes.list`
   - Package action: likely `packages/recipes/actions/recipes-list.ts`.
   - Contracts: narrow list input/result contracts under `packages/recipes/contracts/`.
   - Persistence: calls existing database list seam for the authenticated household.
   - Auth semantics: requires active authenticated actor + selected household context, matching F23 `recipes.create`; anonymous or no-household requests fail closed before persistence.
   - Result shape: recipe rows with id, name, description if cheap/already available, ingredient count, step count, created-at timestamp, and source/provenance if already available. Do not expose raw JSON blobs unless needed.

2. `GET /recipes`
   - Query: optional `limit` integer.
   - Default limit: 10.
   - Maximum limit: 50.
   - Invalid limit (`0`, negative, non-integer, too large) returns the existing typed input problem pattern.
   - Route delegates to `recipes.list`; no direct route-level database logic beyond existing route factory seams.

3. `fond recipes list`
   - Calls `GET /recipes` over HTTP using `FOND_API_BASE_URL`.
   - Renders compact terminal output:
     - Empty state: `No saved recipes yet.` and `Next: fond recipes create "Soy-Garlic Salmon Bowl" ...`
     - Non-empty: `Recipes: N` followed by one line per recipe, newest first, e.g. `- Soy-Garlic Salmon Bowl — 3 ingredients, 2 steps`.
   - Supports `--limit <n>` with the same validation expectations as the API.
   - Does not require Brendan to pass raw user/household IDs.

## BDD-style acceptance scenarios

Scenario 1: list shows saved household recipes
Given Brendan has bootstrapped `Eggers Household` through F23
And he has created `Soy-Garlic Salmon Bowl` through `fond recipes create`
When he runs `fond recipes list`
Then the CLI calls `GET /recipes` over HTTP
And the API resolves Brendan's active local session and selected household
And the CLI prints `Recipes: 1`
And the output includes `Soy-Garlic Salmon Bowl`, `3 ingredients`, and `2 steps`.

Scenario 2: list is household-scoped and newest-first
Given two recipes exist in Brendan's selected household
And one older recipe exists in a different household
When Brendan calls `GET /recipes`
Then the result includes only recipes for Brendan's selected household
And recipes are ordered newest first
And no recipe from the other household is returned.

Scenario 3: list supports a narrow validated limit
Given Brendan has more than one saved recipe
When he runs `fond recipes list --limit 1`
Then the CLI calls `GET /recipes?limit=1`
And the API returns at most one recipe
And the CLI output indicates `Recipes: 1` or equivalent compact count.
Given Brendan runs `fond recipes list --limit 0`
Then the CLI or API returns a typed input error
And no persistence query is called with an invalid limit.

Scenario 4: empty list gives a useful next action
Given Brendan has bootstrapped local Fond state
And no recipes exist for his selected household
When he runs `fond recipes list`
Then the CLI prints `No saved recipes yet.`
And the CLI prints a next command to create a recipe
And the command does not suggest grocery generation, meal planning, LLM recipe generation, or external services.

Scenario 5: list fails closed without household context
Given an anonymous request or an authenticated actor without selected household context
When the actor calls `GET /recipes`
Then the action returns the existing typed auth/household problem code pattern
And recipe persistence is not called
And no cross-household data is returned.

Scenario 6: scope stays API-backed and non-architectural
Given any F24 code path
When it crosses a domain/runtime boundary
Then the CLI uses HTTP API routes instead of importing database queries or domain write logic directly
And the implementation does not add schema migrations unless required to fix an F23 defect discovered with tests
And the implementation does not add recipe detail/edit/delete/import/search, grocery generation, shopping lists, meal planning, nutrition/health/life-data, production auth, external services, deployment, or architecture/package-taxonomy rewrites.

## RED/GREEN test plan and required evidence

Run from `/Users/clyde/dev/fond`.

Required RED evidence before implementation:

- A failing `packages/recipes` action test proving `recipes.list` requires household context, delegates to persistence with the selected household, applies default/max/validated limit semantics, and preserves newest-first household-scoped results.
- A failing API route test proving `GET /recipes` parses `limit`, calls the action with request metadata/auth context, returns typed input/auth problems, and does not bypass package action seams.
- A failing CLI test proving `fond recipes list` calls `GET /recipes`, supports `--limit`, renders non-empty and empty states, and does not import database logic.
- If any schema/database code changes are made, a failing real Postgres/database test must exist before the change. If no database changes are made, document that the existing F23 database seam was reused.

Expected targeted GREEN commands:

```bash
bun test packages/recipes/tests/recipes-list.test.ts --timeout 30000
bun test apps/api/src/routes/recipes-list-route.test.ts --timeout 30000
bun test apps/cli/src/cli.test.ts --timeout 30000
bun run enforce:db-boundaries
bun run enforce:no-db-mocks
bun run enforce:no-focused-tests
./bin/nx run @repo/recipes:typecheck --skip-nx-cache
./bin/nx run @repo/api:typecheck --skip-nx-cache
./bin/nx run @repo/cli:typecheck --skip-nx-cache
```

Expected repo-level GREEN before handoff, unless the implementer documents a concrete local blocker:

```bash
bun run check
bun run db:check
git diff --check
```

Required smoke evidence after GREEN:

```bash
bun run db:migrate
FOND_API_ALLOW_LOCAL_DEV_AUTH=1 DATABASE_URL="$DATABASE_URL" bun run dev:api
FOND_API_BASE_URL=http://127.0.0.1:3000 bun apps/cli/src/main.ts setup bootstrap --user-email brendan@eggers.dev --user-name "Brendan Eggers" --household "Eggers Household" --pantry "Home Pantry"
FOND_API_BASE_URL=http://127.0.0.1:3000 bun apps/cli/src/main.ts recipes create "Soy-Garlic Salmon Bowl" --description "Simple weeknight bowl for salmon, rice, and vegetables." --ingredient "salmon fillet" --ingredient "cooked rice" --ingredient "soy sauce" --step "Season salmon." --step "Cook salmon and serve over rice."
FOND_API_BASE_URL=http://127.0.0.1:3000 bun apps/cli/src/main.ts recipes list
```

The smoke may use an isolated migrated local Postgres helper like F23 did. It must still prove CLI -> API -> local Postgres, not direct SQL and not mocked fetch-only CLI validation.

## Explicit non-goals and forbidden scope

- No recipe detail page/command, edit, delete, import, search, tags, categories, photos, source URLs, servings, timers, nutrition, dietary/allergy claims, or LLM recipe generation.
- No grocery generation, shopping list, purchases, store integration, meal planning, cooking-session tracking, or recommendation engine.
- No hosted auth, OAuth/provider signup, passwords, invite flows, mobile/web onboarding, family sharing, billing, external account linking, or production auth migration.
- No production deployment, Cloudflare mutation, Supabase SDK/local Supabase, external service mutation, credential creation, email sending, publishing, data export, or destructive cleanup.
- No health/life-data/accountability behavior.
- No architecture/package-taxonomy rewrite. Add only the minimum files matching current package/action/API/CLI conventions.
- No schema migration unless tests reveal F23's existing recipe list persistence cannot satisfy the listed behavior. If a migration is needed, block or document the exact defect and keep it surgical.

## Review gate

The reviewer must block if any of these are missing:

- BDD-to-test mapping for every scenario above.
- Honest RED-before-GREEN evidence for action/API/CLI behavior.
- Smoke proof through local API and isolated/local Postgres.
- Proof that CLI remains API-backed.
- Proof that no forbidden scope was added.
