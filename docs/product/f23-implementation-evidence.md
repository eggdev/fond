# F23 implementation evidence

Task: t_92b5db77
Date: 2026-05-07
Workspace: /Users/clyde/dev/fond

## BDD scenarios covered

- Scenario 1: bootstrap creates/selects Brendan as a stable local actor by email/name.
- Scenario 2: bootstrap creates/selects Eggers Household and owner membership idempotently.
- Scenario 3: bootstrap creates/selects Home Pantry under the household without migrating pantry_items to pantry IDs.
- Scenario 4: bootstrap activates a local CLI session used by subsequent local API auth resolution.
- Scenario 5: setup status shows selected user, household, pantries, and recipe proof through the API.
- Scenario 6: recipes create stores ordered ingredient and step strings in a household-scoped recipe.
- Scenario 7: recipes create fails closed without authenticated actor + household context before persistence.
- Scenario 8: recipe input validation rejects blank/non-string narrow inputs; empty ingredient/step lists are accepted explicitly as v1 structured recipe data.
- Scenario 9: CLI -> API -> local Postgres smoke path passed against an isolated migrated local Postgres database.
- Scenario 10: scope stayed local/dev and API-backed.

## RED evidence

The dispatcher reclaimed a previous implementation run and left an already-written uncommitted implementation plus tests in the workspace, so the original test-first RED command output from that run was not recoverable from process logs.

Remediation RED observed in this run before the final fixes:

```text
$ ./bin/nx run @repo/setup:typecheck --skip-nx-cache
failed: tests/setup-bootstrap.test.ts / tests/setup-status.test.ts used stale ActionRequestMetadata shape and setup-status persistence stub missed required user.

$ ./bin/nx run @repo/recipes:typecheck --skip-nx-cache
failed: tests/recipes-create.test.ts persistence stub missed RecipePersistenceRow fields and used stale ActionRequestMetadata shape.
```

Those failures were fixed, then re-run to GREEN below. The behavior tests now encode the BDD acceptance path, but the original pre-implementation RED transcript is unavailable because the prior worker was reclaimed after writing code.

## GREEN evidence

```text
$ bun test packages/database/setup-recipes.integration.test.ts packages/setup/tests/setup-bootstrap.test.ts packages/setup/tests/setup-status.test.ts packages/recipes/tests/recipes-create.test.ts apps/api/src/routes/setup-bootstrap-route.test.ts apps/api/src/routes/setup-status-route.test.ts apps/api/src/routes/recipes-create-route.test.ts apps/cli/src/cli.test.ts --timeout 30000
52 pass, 0 fail, 309 expect() calls, 8 files.
```

```text
$ bun run db:check
Everything's fine 🐶🔥
```

```text
$ bun run enforce:no-db-mocks && bun run enforce:no-focused-tests
exit 0
```

```text
$ ./bin/nx run @repo/database:typecheck --skip-nx-cache
success

$ ./bin/nx run @repo/auth:typecheck --skip-nx-cache
success

$ ./bin/nx run @repo/setup:typecheck --skip-nx-cache
success

$ ./bin/nx run @repo/recipes:typecheck --skip-nx-cache
success

$ ./bin/nx run @repo/api:typecheck --skip-nx-cache
success

$ ./bin/nx run @repo/cli:typecheck --skip-nx-cache
success

$ bun run typecheck
Successfully ran target typecheck for 22 projects
```

```text
$ bun run format:check
All matched files use the correct format.

$ bun run lint:code
Found 0 warnings and 0 errors.

$ git diff --check
exit 0
```

## Smoke transcript

The smoke used `/tmp/f23-smoke.ts` to create an isolated migrated local Postgres database, start the local API on 127.0.0.1 with local/dev auth, then run the CLI against that API. The isolated database was dropped after the run.

```text
$ bun /tmp/f23-smoke.ts
DATABASE: fond_test_e49f16f2_4ef0_4b1a_b16a_ab4425e4245f
API: http://127.0.0.1:63609

$ FOND_API_BASE_URL=http://127.0.0.1:63609 bun apps/cli/src/main.ts "setup" "bootstrap" "--user-email" "brendan@eggers.dev" "--user-name" "Brendan Eggers" "--household" "Eggers Household" "--pantry" "Home Pantry"
User: Brendan Eggers <brendan@eggers.dev>
Household: Eggers Household
Pantry: Home Pantry
Local session: active
Next: fond recipes create "Soy-Garlic Salmon Bowl" ...

$ FOND_API_BASE_URL=http://127.0.0.1:63609 bun apps/cli/src/main.ts "recipes" "create" "Soy-Garlic Salmon Bowl" "--description" "Simple weeknight bowl for salmon, rice, and vegetables." "--ingredient" "salmon fillet" "--ingredient" "cooked rice" "--ingredient" "soy sauce" "--step" "Season salmon." "--step" "Cook salmon and serve over rice."
Recipe created: Soy-Garlic Salmon Bowl
Household: f6036473-f870-4851-8eae-cc815f7d8780
Ingredients: 3
Steps: 2

$ FOND_API_BASE_URL=http://127.0.0.1:63609 bun apps/cli/src/main.ts "setup" "status"
User: Brendan Eggers <brendan@eggers.dev>
Household: f6036473-f870-4851-8eae-cc815f7d8780 (owner)
Pantries: 1 — Home Pantry
Recipes: 1 — latest Soy-Garlic Salmon Bowl
```

## Migration

Added migration: `packages/database/migrations/0006_add-local-setup-pantries-recipes.sql`.

`bun run db:check` result: pass.

## Changed files

- apps/api/src/main.ts
- apps/api/src/routes/recipes-create-route.test.ts
- apps/api/src/routes/recipes-create-route.ts
- apps/api/src/routes/routes.ts
- apps/api/src/routes/setup-bootstrap-route.test.ts
- apps/api/src/routes/setup-bootstrap-route.ts
- apps/api/src/routes/setup-status-route.test.ts
- apps/api/src/routes/setup-status-route.ts
- apps/api/src/start.ts
- apps/cli/src/cli.test.ts
- apps/cli/src/cli.ts
- docs/product/f23-implementation-evidence.md
- docs/product/f23-local-bootstrap-recipe-interaction.md
- packages/database/migrations/0006_add-local-setup-pantries-recipes.sql
- packages/database/queries/bootstrap-local-setup.ts
- packages/database/queries/create-recipe.ts
- packages/database/queries/name-normalization.ts
- packages/database/queries/setup-status.ts
- packages/database/schema.ts
- packages/database/setup-recipes.integration.test.ts
- packages/database/testing/create-isolated-test-database.ts
- packages/recipes/actions/recipes-create.ts
- packages/recipes/contracts/recipes-create-input.ts
- packages/recipes/contracts/recipes-create-result.ts
- packages/recipes/package.json
- packages/recipes/tests/recipes-create.test.ts
- packages/recipes/tsconfig.json
- packages/setup/actions/setup-bootstrap.ts
- packages/setup/actions/setup-status.ts
- packages/setup/contracts/setup-bootstrap-input.ts
- packages/setup/contracts/setup-bootstrap-result.ts
- packages/setup/contracts/setup-status-result.ts
- packages/setup/package.json
- packages/setup/tests/setup-bootstrap.test.ts
- packages/setup/tests/setup-status.test.ts
- packages/setup/tsconfig.json

## Forbidden-scope confirmations

- No hosted auth, OAuth/provider signup, password, invite, or production auth provider flow was added.
- No mobile/web onboarding, settings UI, roles overhaul, billing, external account linking, or household OS surface was added.
- No Cloudflare/Supabase/external service mutation, credential creation, email sending, publishing, or deployment was performed.
- No grocery/shopping/meal planning/LLM recipe generation/nutrition/health/life-data behavior was added.
- Existing `pantry_items` semantics remain household-scoped; they were not migrated to pantry IDs in F23.
- CLI F23 commands call HTTP API routes and do not import database or domain write logic directly.
