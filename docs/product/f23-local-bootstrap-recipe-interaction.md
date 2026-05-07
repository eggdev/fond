# F23: Local bootstrap + recipe interaction slice

Date: 2026-05-07
Status: Selected for implementation tasking
Selector task: t_955260c7
Parent context: t_db303e2e consolidated F15-F22 onto main at 3a590318d5111a080623a845357d5e861f1651c2.
Downstream implementation task: t_92b5db77
Downstream review task: t_193b0f23

## Selected narrow slice

Add the smallest local/dev interaction path that lets Brendan use Fond tomorrow to create durable local product state:

1. Bootstrap Brendan as a local/dev user actor with stable email/name.
2. Create or select `Eggers Household` for Brendan.
3. Create or select a named pantry, initially `Home Pantry`, under that household.
4. Create one minimal structured recipe owned/scoped to the household.
5. Run one CLI smoke interaction against the local API and local Postgres proving the path end to end.

This is an API-backed local bootstrap path, not hosted auth or onboarding. The intended command shape is:

```bash
fond setup bootstrap \
  --user-email brendan@eggers.dev \
  --user-name "Brendan Eggers" \
  --household "Eggers Household" \
  --pantry "Home Pantry"

fond recipes create "Soy-Garlic Salmon Bowl" \
  --description "Simple weeknight bowl for salmon, rice, and vegetables." \
  --ingredient "salmon fillet" \
  --ingredient "cooked rice" \
  --ingredient "soy sauce" \
  --step "Season salmon." \
  --step "Cook salmon and serve over rice."

fond setup status
```

Use the existing CLI naming style: nouns first (`pantry add`, `pantry cook`) and compact operational output. `setup bootstrap`, `setup status`, and `recipes create` fit the current style better than a broad `onboarding` or `household os` command.

## Product rationale

The previous F15-F22 work made read-only pantry cooking useful, but Brendan still lacks a first-run local product state: there is no reliable CLI path from a clean dev database to “I am Brendan in my household with a pantry and a saved recipe.” Without that, every food wedge remains demo-like or dependent on hand-inserted IDs/headers.

F23 should make Fond feel like a single persistent kitchen product tomorrow while staying deliberately local and small. The product win is not auth, invitations, mobile onboarding, recipe generation, or meal planning. The win is durable local identity + household + pantry + recipe truth that future pantry/cooking commands can stand on.

## Existing repo facts that constrain the slice

- `packages/database/schema.ts` already has durable `users`, `households`, `household_memberships`, `local_sessions`, `pantry_items`, `pantry_item_events`, and action idempotency records.
- `local_sessions` is explicitly documented as a local CLI convenience and not a production auth session.
- `packages/auth/adapters/create-local-session-resolve-auth.ts` can resolve the active local session into authenticated actor + household context.
- `apps/api/src/main.ts` currently defaults to explicit dev-header auth when `FOND_API_ALLOW_LOCAL_DEV_AUTH=1`; local-session auth is present as a package adapter but is not yet wired as the default local API resolver.
- Existing CLI commands are thin HTTP clients over API routes and must not import database/domain write logic directly.
- Existing pantry state is currently household-scoped via `pantry_items.household_id`; there is no named `pantries` table yet.
- There is no `recipes` schema/package/API/CLI surface yet.

## Proposed product behavior

### Action/API surface

Add exactly these local/dev actions and API routes:

1. `setup.bootstrap`
   - CLI: `fond setup bootstrap --user-email <email> --user-name <name> --household <name> --pantry <name>`
   - Route: `POST /setup/bootstrap`
   - Persistence: creates or selects user, household, membership, active local session, and pantry.
   - Actor semantics: local/dev bootstrap actor only; it exists to create the first local actor and household. It must not pretend to be hosted signup.
   - Idempotency: deterministic create-or-select by email + household name + pantry name. It may accept/send an idempotency key, but replay must not create duplicate user/household/pantry/session rows.

2. `setup.status`
   - CLI: `fond setup status`
   - Route: `GET /setup/status`
   - Persistence: read-only view of active local session, selected household, and pantry count/names.
   - Auth semantics: should use the active local session resolver once bootstrap has created a session. If no active local session exists, return a typed “not bootstrapped” result, not anonymous success.

3. `recipes.create`
   - CLI: `fond recipes create <name> [--description <text>] [--notes <text>] [--ingredient <text> ...] [--step <text> ...]`
   - Route: `POST /recipes`
   - Persistence: creates a household-scoped recipe record in local Postgres.
   - Auth semantics: requires authenticated actor and selected household context; fails closed before persistence if missing.
   - Idempotency: create command should send `x-idempotency-key` and replay safely for the same actor + household + recipe payload.

4. `recipes list` or recipe inclusion in `setup status`
   - Minimum acceptable tomorrow proof is either `fond recipes list` or `fond setup status` showing the created recipe count/latest recipe. Prefer `fond recipes list` if it stays small.
   - Route: `GET /recipes` if implementing `recipes list`; otherwise keep `setup.status` sufficient for smoke proof.

### Minimal schema semantics

Add only the schema required for tomorrow:

1. `pantries`
   - `id uuid primary key defaultRandom()`
   - `household_id uuid not null references households(id)`
   - `name text not null`
   - `created_at`, `updated_at`
   - uniqueness: active/current unique `(household_id, normalized_name)` or `(household_id, name)` after normalization, matching existing pantry item name-normalization style.

2. `recipes`
   - `id uuid primary key defaultRandom()`
   - `household_id uuid not null references households(id)`
   - optional `created_by_user_id uuid references users(id)` if implementer can add it without broadening scope; otherwise record `created_by_actor_id text not null`.
   - `name text not null`
   - `description text` or `notes text` (one is sufficient; do not over-model)
   - `ingredients jsonb not null default []` as ordered strings for v1
   - `steps jsonb not null default []` as ordered strings for v1
   - `source text not null default 'cli'`
   - `created_at`, `updated_at`
   - uniqueness: do not force unique recipe names unless implementation needs idempotent replay. If uniqueness is used for idempotency, scope it to household and normalized name.

Do not migrate existing `pantry_items` to point at `pantries` in F23. For tomorrow, a named pantry can exist as household-scoped product state while existing pantry item commands remain household-scoped. A later slice can attach pantry items to pantry IDs if the product needs multiple pantries. That deferral is intentional to avoid destabilizing F15-F22.

### CLI output requirements

`fond setup bootstrap` should print compact proof, not JSON dumps:

- `User: Brendan Eggers <brendan@eggers.dev>`
- `Household: Eggers Household`
- `Pantry: Home Pantry`
- `Local session: active`
- `Next: fond recipes create "Soy-Garlic Salmon Bowl" ...`

`fond recipes create` should print:

- `Recipe created: Soy-Garlic Salmon Bowl`
- `Household: Eggers Household` or household ID if name is not cheaply available
- `Ingredients: 3`
- `Steps: 2`

`fond setup status` should print the current selected user/household/pantry and enough recipe proof to confirm the smoke path.

## BDD-style acceptance scenarios

Scenario 1: bootstrap creates Brendan as a stable local actor
Given a clean local Postgres database with identity migrations applied
And the local API is running on `127.0.0.1` with explicit local/dev bootstrap enabled
When Brendan runs `fond setup bootstrap --user-email brendan@eggers.dev --user-name "Brendan Eggers" --household "Eggers Household" --pantry "Home Pantry"`
Then the API creates or selects one `users` row for `brendan@eggers.dev` with display name `Brendan Eggers`
And the bootstrap result includes the stable user ID
And the output does not mention provider signup, passwords, invite links, OAuth, production auth, or deployment.

Scenario 2: bootstrap creates or selects Brendan's household and membership
Given the same bootstrap command
When the API handles `setup.bootstrap`
Then it creates or selects one `households` row named `Eggers Household`
And it creates or selects a `household_memberships` row connecting Brendan to that household with role `owner`
And repeated bootstrap with the same email and household name does not create duplicate household or membership rows.

Scenario 3: bootstrap creates or selects a named pantry under the household
Given Brendan has a local user and `Eggers Household`
When bootstrap includes `--pantry "Home Pantry"`
Then Fond creates or selects one `pantries` row scoped to `Eggers Household`
And repeated bootstrap with the same household and pantry name does not create duplicates
And no existing `pantry_items` behavior is migrated, rewritten, or regressed in this slice.

Scenario 4: bootstrap activates a local CLI session
Given bootstrap succeeds
When the result is committed
Then Fond stores one active `local_sessions` row for Brendan and `Eggers Household`
And the local API can resolve subsequent CLI/API calls as authenticated Brendan with household role `owner`
And unauthenticated requests to household-scoped write actions still fail closed before persistence.

Scenario 5: setup status shows selected local product context
Given bootstrap has activated Brendan's local session
When Brendan runs `fond setup status`
Then the CLI calls the API over HTTP
And the API returns the selected user, household, active session, and pantry list/count from local Postgres
And the CLI renders a compact terminal status without requiring Brendan to pass raw user or household IDs.

Scenario 6: recipe creation stores a minimal structured household recipe
Given Brendan has bootstrapped `Eggers Household`
When he runs `fond recipes create "Soy-Garlic Salmon Bowl" --description "Simple weeknight bowl for salmon, rice, and vegetables." --ingredient "salmon fillet" --ingredient "cooked rice" --ingredient "soy sauce" --step "Season salmon." --step "Cook salmon and serve over rice."`
Then the CLI calls `POST /recipes` over HTTP with a JSON body containing name, description, ordered ingredient strings, and ordered step strings
And the API creates a durable `recipes` row scoped to `Eggers Household`
And the result includes recipe ID, name, household ID, ingredient count, step count, and provenance.

Scenario 7: recipe creation requires household context
Given an anonymous request or an authenticated actor without selected household context
When the actor calls `POST /recipes`
Then the action returns the existing typed auth/household problem code pattern
And recipe persistence is not called
And no recipe row is inserted.

Scenario 8: recipe input is narrow and validated
Given Brendan calls `fond recipes create` with a blank name
When the request reaches the API
Then the API returns a typed input problem
And no recipe row is inserted.
Given Brendan calls `fond recipes create "Toast"` with no ingredients or steps
Then Fond may either accept an empty structured recipe or require at least one ingredient/step, but the behavior must be explicit in tests and CLI help.

Scenario 9: smoke path proves end-to-end local persistence
Given a migrated local Postgres database
And the local API is running against that database
When the implementer runs the bootstrap command, recipe create command, and status/list proof command from the CLI
Then the transcript shows user, household, pantry, active local session, and recipe state persisted through API routes
And the proof is not a mocked fetch-only CLI test.

Scenario 10: scope stays local/dev and API-backed
Given any F23 command
When it crosses a domain/runtime boundary
Then the CLI uses HTTP API routes instead of importing database queries or domain write logic directly
And the implementation does not add hosted auth, provider signup, password flows, email invites, mobile/web onboarding, production deploys, external services, grocery shopping, recipe generation, meal planning, health/life-data behavior, or a broad household OS.

## Implementation tasks to execute next

Existing child task t_92b5db77 should implement this spec. If it needs splitting, split in this order and keep dependencies explicit:

1. Database/bootstrap foundation: add `pantries` and `recipes` schema/migrations plus DB query seams for create-or-select bootstrap and recipe create/list. Verify with real Postgres integration tests and `bun run db:check`.
2. Setup package/API: add `setup.bootstrap` and `setup.status` contracts/actions/routes using local/dev bootstrap semantics and active local session resolution. Verify fail-closed auth and idempotent create-or-select behavior.
3. Recipes package/API: add `recipes.create` and optional `recipes.list` contracts/actions/routes. Verify household scoping, input validation, idempotency, and no persistence on missing household context.
4. CLI: add `fond setup bootstrap`, `fond setup status`, and `fond recipes create` (plus optional `fond recipes list`) as thin HTTP calls. Verify requests, idempotency headers for writes, help text, compact output, and no direct DB imports.
5. Smoke proof: run local Postgres + migrated API + CLI commands and record the transcript Brendan can rerun tomorrow.

If the implementer can complete all five in one small TDD pass, one backend task is acceptable. If schema/auth/session wiring becomes risky, split before coding rather than carrying an oversized diff.

## RED/GREEN test plan and required evidence

Run from `/Users/clyde/dev/fond`.

Required RED evidence before implementation:

- A failing package/database integration test proving bootstrap creates/selects user, household, membership, local session, pantry, and recipe rows against real Postgres.
- A failing setup action/API route test for `setup.bootstrap` and `setup.status`.
- A failing recipes action/API route test for `recipes.create` requiring authenticated actor + household context.
- A failing CLI test proving `fond setup bootstrap` calls `POST /setup/bootstrap`, `fond recipes create` calls `POST /recipes`, and `fond setup status` calls the API without DB imports.

Expected targeted GREEN commands:

```bash
bun test packages/database/pantry.integration.test.ts --timeout 30000
bun test packages/setup/tests/setup-bootstrap.test.ts packages/setup/tests/setup-status.test.ts --timeout 30000
bun test packages/recipes/tests/recipes-create.test.ts --timeout 30000
bun test apps/api/src/routes/setup-bootstrap-route.test.ts apps/api/src/routes/setup-status-route.test.ts apps/api/src/routes/recipes-create-route.test.ts --timeout 30000
bun test apps/cli/src/cli.test.ts --timeout 30000
bun run db:check
bun run enforce:no-db-mocks && bun run enforce:no-focused-tests
./bin/nx run @repo/database:typecheck --skip-nx-cache
./bin/nx run @repo/auth:typecheck --skip-nx-cache
./bin/nx run @repo/api:typecheck --skip-nx-cache
./bin/nx run @repo/cli:typecheck --skip-nx-cache
```

If package names differ after inspection, use the actual Nx project names and record the substitution.

Required smoke evidence after GREEN:

```bash
bun run db:migrate
FOND_API_ALLOW_LOCAL_DEV_AUTH=1 DATABASE_URL="$DATABASE_URL" bun run dev:api
FOND_API_BASE_URL=http://127.0.0.1:3000 bun apps/cli/src/main.ts setup bootstrap --user-email brendan@eggers.dev --user-name "Brendan Eggers" --household "Eggers Household" --pantry "Home Pantry"
FOND_API_BASE_URL=http://127.0.0.1:3000 bun apps/cli/src/main.ts recipes create "Soy-Garlic Salmon Bowl" --description "Simple weeknight bowl for salmon, rice, and vegetables." --ingredient "salmon fillet" --ingredient "cooked rice" --ingredient "soy sauce" --step "Season salmon." --step "Cook salmon and serve over rice."
FOND_API_BASE_URL=http://127.0.0.1:3000 bun apps/cli/src/main.ts setup status
```

The exact launcher may change if the repo has a better local `fond` command by implementation time. The proof must still be CLI -> API -> local Postgres, not direct SQL and not mocked fetch.

## Explicit non-goals and forbidden scope

- No hosted auth, OAuth/provider signup, passwords, password reset, magic links, email verification, invite flow, team/member management UI, or production auth migration.
- No mobile/web onboarding, settings UI, household OS, roles/permissions overhaul, family sharing, billing, or external account linking.
- No production deployment, Cloudflare mutation, Supabase SDK/local Supabase, external service creation, credential creation, email sending, publishing, or data export.
- No grocery generation, shopping list, purchases, store integration, missing-ingredient suggestions, or meal-plan generation.
- No LLM recipe generation, recipe recommendation engine, nutrition/calorie claims, allergy/dietary guarantees, medical advice, health/life-data/accountability behavior, or cooking-session tracking.
- No broad migration of existing pantry item semantics to multi-pantry IDs in F23. Named pantry creation is allowed as local product state; attaching all pantry item flows to pantry IDs is a later explicit slice.
- No CLI direct database writes for bootstrap/recipes unless the implementer blocks with a concrete reason the API route cannot be made to work safely for tomorrow.
- No architecture/package-taxonomy rewrite. Add the minimum package/files that match current VSA/CQRS conventions and existing package boundary rules.

## Decision notes

- Pantry table is included because the user explicitly requested creating/adding a pantry, and the current schema has household-scoped pantry items but no named pantry entity. Creating a lightweight household-scoped `pantries` table is the smallest honest interpretation that does not pretend the household itself is a pantry.
- Existing `pantry_items` remain household-scoped for now to avoid destabilizing F15-F22. This creates a temporary product seam: there is a named pantry record, but item commands still operate on household pantry contents. That trade-off is acceptable for tomorrow and must be called out in implementation notes.
- Recipe ingredients/steps should be JSON arrays of strings for v1 because tomorrow needs durable structured fields, not a recipe modeling system. Normalized ingredient catalog, quantities, timers, nutrition, and instructions quality are deferred.
- Local session semantics are already established in the repo; F23 should wire and prove them, not invent a provider-auth model.
