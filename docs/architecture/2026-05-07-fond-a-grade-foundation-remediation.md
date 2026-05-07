# ADR: Fond A-Grade Foundation Remediation

Date: 2026-05-07
Status: Proposed
Owner: Fond architecture
Scope: foundation remediation only; no product feature expansion

## Context

Fond's architecture constitution already sets the right target: apps are adapters, business mutations run through the Effect action kernel, bounded-context packages own their domain seams, and UI/read-side code reads projections while writes use typed action intents. The current repository is useful and test-backed, but the foundation is B- rather than A-range because several implementation slices advanced product behavior before the storage/runtime seams were fully normalized.

This ADR records the canonical remediation plan. It does not authorize new product features. It exists to make the next foundation work narrow, testable, and reversible.

Inspected sources:

- `docs/constitutions/2026-04-20-architecture-constitution.md`
- `docs/development/database.md`
- `docs/architecture/package-taxonomy.md`
- `apps/cli/src/cli.ts`
- `apps/api/src/routes/routes.ts`
- `packages/runtime/*`
- `packages/pantry/actions/*`
- `packages/recipes/actions/*`
- `packages/setup/actions/*`
- `scripts/enforce-*.mjs`

## Current grade: B-

The repo is not B- because it lacks ambition. It is B- because the intended architecture is visible, but key seams are still inconsistent.

### What is already strong

- The constitution is explicit that `apps/*` are adapters, business logic is Effect-native, and mutations must run through kernel-executed actions.
- `packages/runtime` already provides action definition, action context creation, idempotency-key checks, capability checks, structured action logs, and tracing around `invokeAction`.
- `apps/api/src/routes/routes.ts` is a thin route registry and keeps route composition in the app layer.
- `apps/cli/src/cli.ts` uses HTTP requests to the API rather than importing database code, preserving the CLI-as-adapter rule.
- Database doctrine is documented: Docker Postgres locally, Drizzle migrations as source of truth, no Supabase SDK, no local Supabase stack, no DB mocks for SQL semantics, and real Postgres for persistence tests.
- Enforcement scripts already exist for repository shape, package boundaries, database boundaries, no DB mocks, branch naming, and focused tests.

### Why it is not A-range yet

1. Several action modules directly create database clients.
   Examples exist in pantry, recipe, and setup actions via `createDatabaseClient(...)`. This contradicts the target that action handlers receive runtime-provided capabilities/stores rather than constructing infrastructure.

2. Domain persistence semantics currently live under `packages/database/queries/*`.
   The database package is doing more than SQL/client primitives. It owns named pantry, recipe, and setup query semantics today. That made early slices fast, but it blurs bounded-context ownership and makes domain packages depend on a central semantic persistence package.

3. Read/query seams are mixed into action shape.
   Read-only product surfaces such as pantry cookable/status/guide and recipe list/show/check are exposed as actions. That was a pragmatic way to get the CLI/API habit loop working through one invocation pattern, but it obscures the write/read split that the constitution calls out.

4. The CLI exposes implementation-card sprawl.
   `apps/cli/src/cli.ts` currently advertises many nested pantry-cooking commands (`brief`, `seed`, `seed why`, `handoff`, `ready`, `ready inspect`, `status`, `status why`, `status next`, `status guide`, `status entry`, `why <name>`). These are useful implementation seams, but they should not all be canonical product surfaces.

5. Runtime transaction/idempotency is present but not authoritative enough.
   The kernel verifies idempotency key presence and context match, and it checks whether a transactional action has a `tx`. Persistent replay storage, database-backed transaction orchestration, and action-owned store injection are still deferred.

6. Enforcement guards permit known transitional exceptions.
   Current docs allow pantry/setup/recipe actions to call named database-package queries. That exception should shrink phase-by-phase until direct client creation is impossible outside approved composition roots and database/test packages.

## Direct DB access completion map

This section is the concrete no-direct-DB-access map for the current repo. It is intentionally narrower than the full A-grade remediation: it only addresses imports of `@repo/database` outside `packages/database` and the final allowed persistence seams.

### BDD/TDD scenario for the seam

Scenario: direct database access is impossible outside approved persistence seams.

- Given an app adapter, CLI command, route handler, or action module needs persisted Fond state
- When it is implemented or changed
- Then it must call an approved action/query/store seam, not import `@repo/database`, Drizzle, or a raw Postgres client directly
- And the static database-boundary gate must fail if a new non-approved module imports `@repo/database/client`, `@repo/database/queries/*`, `postgres`, `pg`, or Drizzle driver adapters
- And persistence behavior claims must still be proven with real Postgres tests through `@repo/database/testing/*`, not DB mocks

RED baseline captured on 2026-05-07: static import inventory still finds 31 non-test `@repo/database` imports outside `packages/database`, including action-level DB client creation in pantry, recipes, and setup. This is the current failing architecture state the completion checklist below must burn down. GREEN target: the same inventory should show only the API local-dev session composition exception and package-local persistence/store modules explicitly approved by this ADR; actions, routes, and CLI code should show zero direct `@repo/database` imports.

### Final allowed state

Allowed to import `@repo/database` directly:

1. `packages/database/**`
   - Owns Drizzle schema, migrations, SQL query primitives, database client lifecycle, transaction helpers, and isolated real-Postgres test harnesses.
2. Approved package-local persistence/store implementations
   - Paths must be explicitly persistence/store/query implementation modules, not action modules. Preferred shape:
     - `packages/pantry/persistence/**` or `packages/pantry/stores/**`
     - `packages/recipes/persistence/**` or `packages/recipes/stores/**`
     - `packages/setup/persistence/**` or `packages/setup/stores/**` if setup remains its own package
   - These modules may import `@repo/database/client` and `@repo/database/queries/*` only while they are the domain-owned adapters around SQL primitives. They should expose semantic interfaces to actions/routes.
3. `apps/api/src/main.ts` local-dev session resolver exception
   - Temporary exception for wiring `createDatabaseClient` and `findActiveLocalSession` into local API auth/session composition.
   - Must stay documented and must not spread into route files.
   - Long-term replacement: move local-session lookup behind an auth/session persistence seam and leave `main.ts` as composition-only wiring.
4. Test files using real database harnesses
   - Tests may import `@repo/database/testing/*` to create isolated migrated Postgres databases.
   - Database package integration tests may import database query primitives.
   - Domain/action tests should not import database row types just to build in-memory fixtures; those row/result contracts should move to package-local fixture builders or domain persistence contracts.

Forbidden after completion:

- `apps/cli/**` importing `@repo/database` or domain internals; CLI remains HTTP-only.
- `apps/api/src/routes/**` importing `@repo/database`; routes call actions/query seams.
- `packages/*/actions/**` importing `@repo/database/client`, `@repo/database/queries/*`, Drizzle, or raw Postgres drivers.
- New semantic product queries added under `packages/database/queries/*` without an approved ADR update.
- Tests mocking `@repo/database`, Drizzle, or Postgres for SQL behavior.

### Current non-test direct imports to eliminate or justify

Keep as a narrow temporary exception:

- `apps/api/src/main.ts`
  - Current imports: `@repo/database/client`, `@repo/database/queries/find-active-local-session`.
  - Final state: allowed only as the documented local-dev resolver composition exception until a local-session store is introduced.

Standardize as approved package-local persistence/store seams:

- `packages/pantry/persistence/pantry-item-create-store.ts`
  - Current imports: `@repo/database/client`, `@repo/database/queries/create-pantry-item`.
  - Final state: approved style, but standardize naming/export surface so actions depend on `PantryItemCreateStore`, not database query types. This module becomes the model for pantry create/consume/remove/list stores.

Move out of actions into pantry persistence/query seams:

- `packages/pantry/actions/pantry-item-consume.ts`
  - Current imports: `@repo/database/client`, `@repo/database/queries/consume-pantry-item-by-name`.
  - Target seam: `packages/pantry/persistence/pantry-item-consume-store.ts` exposing `PantryItemConsumeStore.consumeIdempotentByName(...)`.
- `packages/pantry/actions/pantry-item-remove.ts`
  - Current imports: `@repo/database/client`, `@repo/database/queries/remove-pantry-item-by-name`.
  - Target seam: `packages/pantry/persistence/pantry-item-remove-store.ts` exposing `PantryItemRemoveStore.removeIdempotentByName(...)`.
- `packages/pantry/actions/pantry-contents-list.ts`
  - Current imports: `@repo/database/client`, `@repo/database/queries/list-pantry-contents`, plus database row type imports.
  - Target seam: `packages/pantry/queries/pantry-contents-query.ts` or `packages/pantry/persistence/pantry-contents-store.ts` exposing pantry-owned read rows/results.
- `packages/pantry/actions/pantry-cookable-list.ts`, `pantry-cookable-brief.ts`, `pantry-cookable-explain.ts`, `pantry-cookable-seed.ts`
  - Current imports: `@repo/database/client`, `@repo/database/queries/list-pantry-contents`, and/or `PantryItemPersistenceRow` from `@repo/database/queries/create-pantry-item`.
  - Target seam: read from a pantry-owned `PantryContentsQuery`/`PantryCookableQuery`; keep cooking-status logic pure over pantry-owned DTOs.
- `packages/pantry/actions/pantry-cooking-entry.ts`, `pantry-cooking-guide.ts`, `pantry-cooking-handoff.ts`, `pantry-cooking-inspection.ts`, `pantry-cooking-next.ts`, `pantry-cooking-readiness.ts`, `pantry-cooking-status.ts`, `pantry-cooking-status-explanation.ts`, `pantry-seed-explain.ts`
  - Current imports: database `PantryItemPersistenceRow` type only.
  - Target seam: replace with pantry-owned fixture/result type, for example `packages/pantry/persistence/pantry-item-row.ts` or `packages/pantry/contracts/pantry-item-read-model.ts`. These files should not know that the row came from `@repo/database`.

Move out of actions into recipe stores/queries:

- `packages/recipes/actions/recipes-create.ts`
  - Current imports: `@repo/database/client`, `@repo/database/queries/create-recipe`.
  - Target seam: `packages/recipes/persistence/recipe-store.ts` exposing `RecipeStore.create(...)`.
- `packages/recipes/actions/recipes-cook.ts`, `recipes-check.ts`, `recipes-list.ts`, `recipes-show.ts`
  - Current imports: `@repo/database/client`, `@repo/database/queries/create-recipe`.
  - Target seams: `RecipeStore` for recipe mutations/status changes and `RecipeCatalogQuery`/`RecipeReadModelQuery` for list/show/check/cook reads. Read-only behavior should migrate in the Phase 3 read/query split; do not keep these as direct database-backed actions.

Move out of actions into setup/local-dev stores/queries:

- `packages/setup/actions/setup-bootstrap.ts`
  - Current imports: `@repo/database/client`, `@repo/database/queries/bootstrap-local-setup`.
  - Target seam: `packages/setup/persistence/setup-bootstrap-store.ts` or a clearer local-dev setup package exposing `SetupBootstrapStore.bootstrap(...)`.
- `packages/setup/actions/setup-status.ts`
  - Current imports: `@repo/database/client`, `@repo/database/queries/setup-status`.
  - Target seam: `packages/setup/queries/setup-status-query.ts` exposing `SetupStatusQuery.getStatus(...)`.

Clean up test-only database type leakage:

- Pantry action tests currently import `PantryItemPersistenceRow` from `@repo/database/queries/create-pantry-item` for fixture construction.
- Final state: pure pantry tests use pantry-owned read-model fixtures. Integration tests may still use `@repo/database/testing/*` to prove SQL behavior against isolated Postgres.

### Completion checklist

1. Pantry create store standardization
   - [ ] Rename or document `packages/pantry/persistence/pantry-item-create-store.ts` as an approved persistence seam.
   - [ ] Export pantry-owned persistence input/result/row contracts from pantry, not by re-exporting database query types as the action-facing API.
   - [ ] Prove `pantry.item.create` behavior unchanged through existing route/action tests.

2. Pantry mutation stores
   - [ ] Add `PantryItemConsumeStore` and migrate `pantry-item-consume.ts` to depend on it.
   - [ ] Add `PantryItemRemoveStore` and migrate `pantry-item-remove.ts` to depend on it.
   - [ ] Remove `@repo/database/client` imports from pantry action files.
   - [ ] Keep real-Postgres integration coverage for idempotency, household scoping, events, and fingerprint mismatch behavior.

3. Pantry read/query seam
   - [ ] Add pantry-owned contents/cookable query seam returning pantry-owned DTOs.
   - [ ] Migrate `pantry-contents-list.ts` and cookable/cooking read actions to that seam.
   - [ ] Replace action/test imports of database `PantryItemPersistenceRow` with pantry-owned fixture/read-model types.
   - [ ] Preserve CLI/API output for pantry list and cooking commands.

4. Recipe persistence/query seam
   - [ ] Add `RecipeStore` for recipe create/mutation behavior.
   - [ ] Add `RecipeCatalogQuery` or equivalent for recipe list/show/check/cook read behavior.
   - [ ] Remove `@repo/database/client` and `@repo/database/queries/create-recipe` imports from recipe action files.
   - [ ] Preserve current recipe CLI/API behavior.

5. Setup/local-dev seam
   - [ ] Add setup bootstrap and status persistence/query seams under `packages/setup` or an explicitly named local-dev package.
   - [ ] Remove `@repo/database/client`, `bootstrap-local-setup`, and `setup-status` imports from setup action files.
   - [ ] Preserve local setup CLI/API behavior.

6. API composition exception shrink
   - [ ] Keep `apps/api/src/main.ts` as the only app-layer direct DB exception during this remediation.
   - [ ] Add a follow-up seam for local session lookup before removing the exception.
   - [ ] Ensure no route file imports `@repo/database`.

7. Enforcement tightening
   - [ ] Replace the broad `approvedDomainDatabaseConsumers` package allowlist with path-scoped allowlists for approved `persistence`, `stores`, or `queries` implementation modules.
   - [ ] Add BDD fixtures proving `packages/*/actions/**` direct database imports fail.
   - [ ] Add fixtures proving package-local persistence/store modules are allowed only when explicitly scoped.
   - [ ] Ensure error messages point to this ADR and the owning package seam.

8. Final verification gate
   - [ ] Static inventory outside `packages/database` shows only documented exceptions and approved package-local persistence/store modules.
   - [ ] `bun run enforce:db-boundaries`
   - [ ] `bun run enforce:boundaries`
   - [ ] `bun run enforce:no-db-mocks`
   - [ ] Real Postgres tests for any moved SQL/persistence semantics.
   - [ ] `bun run check`

## Decision

Fond will remediate the foundation toward these target decisions.

### Decision 1: actions do not directly create DB clients

Action handlers must not call `createDatabaseClient()` or construct drivers/pools. Actions receive their persistence capability through the runtime environment, a store/query dependency, or an action factory dependency supplied by the composition root.

Allowed places for database client creation:

- `packages/database/*` client/testing/migration helpers.
- App composition roots where runtime dependencies are wired, such as a narrowly documented local-dev API auth exception.
- Test harnesses that create isolated real Postgres databases through `@repo/database/testing/*`.

Transitional note: existing action factory options such as `createItem`, `listContents`, or `findRecipeForHouseholdByName` can be reused as seams during migration, but they should move toward domain-owned store/query interfaces instead of ad hoc optional callbacks.

### Decision 2: domain packages own semantic stores and queries; database owns SQL/client primitives

`packages/database` owns:

- Drizzle schema and migrations.
- Database client factory and lifecycle primitives.
- Transaction helpers and low-level SQL/Drizzle utilities.
- Test database harnesses.
- Primitive row mapping helpers only when they are genuinely storage-level.

Bounded-context packages own:

- Semantic store/query interfaces.
- Domain-specific query names and result contracts.
- Invariant-aware persistence orchestration.
- Read model/projection contracts for their domain.

Target examples:

- `packages/pantry/stores/pantry-item-store.ts`
- `packages/pantry/queries/pantry-contents-query.ts`
- `packages/recipes/stores/recipe-store.ts`
- `packages/recipes/queries/recipe-read-model.ts`
- `packages/setup/queries/setup-status-query.ts` or an explicit setup/local-dev package if setup remains cross-context.

The database package may still provide reusable SQL primitives, but it should not be the semantic home for `createPantryItem`, `listPantryContents`, `createRecipe`, `bootstrapLocalSetup`, or similarly domain-named behavior once the remediation is complete.

### Decision 3: mutations are kernel-executed actions; reads are query/projection seams

Mutations remain typed action intents executed through `invokeAction` and `ActionContext`.

Reads should be exposed as named query/projection seams. They may be invoked by API/CLI adapters, but they should not pretend to be mutations just to reuse action plumbing.

Pragmatic rule:

- Keep existing read actions stable until the query seam exists and callers are migrated.
- Introduce query/projection seams behind the same API/CLI output first.
- Deprecate read-only action definitions only after contract tests prove no behavior changed.

### Decision 4: API and CLI are adapters

`apps/api` owns HTTP routing, request parsing, response mapping, auth/session composition, and invocation of public actions/queries.

`apps/cli` owns terminal argument parsing, compact output formatting, and HTTP calls to the API. It must not import database, domain internals, or runtime implementation details.

The CLI should continue to call the API, not local package actions, so local and future deployed behavior share the same product path.

### Decision 5: canonical CLI/product surfaces hide implementation-card sprawl

Implementation cards can exist for testing, debugging, and incremental design, but the canonical CLI should expose a small product spine.

Target product surfaces:

- `fond setup status`
- `fond setup bootstrap ...`
- `fond pantry add|list|consume|remove`
- `fond pantry cook` as the canonical read-only cooking entry
- `fond recipes create|list|show|cook|check`

Non-canonical/deep commands should either become hidden diagnostics, developer-only routes, or folded behind the canonical entry card. This ADR does not remove any command; it requires a compatibility-preserving plan before command deprecation.

### Decision 6: Zero stays future sync/query infrastructure, not source of truth

Postgres remains the authoritative source of truth. Drizzle migrations remain the source-linked schema representation. Zero may later provide client sync/query behavior, offline reads, optimism, and reconciliation, but it does not own mutation semantics or canonical persistence.

No phase in this plan implements full Zero integration. Contract-only preparation is allowed when it clarifies query/projection boundaries without adding runtime sync scope.

## Consequences

### Benefits

- Domain ownership becomes clearer: pantry owns pantry semantics, recipes owns recipe semantics, setup/local-dev owns setup semantics.
- Runtime dependency injection becomes testable without action-level connection lifecycle code.
- Real Postgres tests can focus on persistence behavior rather than incidental action factories.
- CLI/API stay stable while internal seams are normalized behind them.
- Future Zero integration has explicit read/projection contracts to attach to.

### Costs

- The repo will temporarily have adapter shims while behavior moves from database-package queries to domain stores/queries.
- More files will exist in domain packages, but they will represent earned boundaries rather than generic repository boilerplate.
- Tests must be reorganized: pure domain/read-model tests stay fast; SQL semantics move to real-Postgres store/query integration tests.
- Enforcement scripts need phased tightening so remediation does not break all existing slices at once.

### Rejected alternatives

1. Leave database-package semantic queries in place.
   Rejected because it keeps bounded-context semantics centralized in `packages/database` and makes the architecture constitution aspirational.

2. Move all persistence behind generic repositories.
   Rejected as architecture astronautics. Fond needs semantic stores/queries per bounded context, not generic CRUD repositories.

3. Convert every read action immediately.
   Rejected because it is high-churn and risks behavior drift. Query seams should be introduced behind existing API/CLI contracts first.

4. Implement Zero now.
   Rejected because it would distract from the source-of-truth cleanup. Zero earns its place after Postgres/domain/query seams are clean.

## Phased implementation plan

Each phase is independently shippable. Do not start a phase until the previous phase's gates pass on `main` or on the active remediation branch.

### Phase 0: baseline inventory and executable guardrails

Goal: capture current exceptions and make the target testable before refactoring.

Likely files to change:

- `docs/development/database.md`
- `docs/architecture/package-taxonomy.md`
- `scripts/enforce-database-boundaries.mjs`
- `scripts/enforce-database-boundaries.test.ts`
- `scripts/enforce-package-boundaries.mjs`
- `scripts/enforce-package-boundaries.test.ts`

Implementation notes:

- Add an explicit transitional allowlist for existing direct database client creation in action packages.
- Add failing BDD scenarios for one newly forbidden direct DB-client import in an action module.
- Add failing BDD scenarios for any broadening of database-package semantic query ownership.
- Make enforcement output name the ADR and the phase that must remove the exception.

Acceptance criteria:

- Existing repo checks stay green.
- The allowlist is explicit, finite, and names the exact files or package scopes being remediated.
- A fixture that imports `@repo/database/client` from a new action file fails with a clear message.
- A fixture that imports raw database drivers outside `packages/database` fails with a clear message.
- Documentation names the temporary exceptions and their removal phase.

Proof requirements:

- BDD scenario first in enforcement tests.
- RED evidence: the new failing fixture passes or is not detected before the enforcement change.
- GREEN evidence: the same fixture fails with the intended message after the enforcement change.
- `bun run enforce:db-boundaries`
- `bun run enforce:boundaries`
- `bun run check`

Real Postgres requirement:

- Not required unless enforcement changes touch database test harness behavior.

### Phase 1: introduce domain-owned store/query interfaces without changing behavior

Goal: create pantry, recipe, and setup semantic seams in their owning packages while delegating to existing database queries internally.

Likely files to change:

- `packages/pantry/stores/*`
- `packages/pantry/queries/*`
- `packages/pantry/tests/*`
- `packages/recipes/stores/*`
- `packages/recipes/queries/*`
- `packages/recipes/tests/*`
- `packages/setup/queries/*` or a clearer local setup package path
- `packages/setup/tests/*`
- `packages/database/queries/*` only for exports/types needed by transitional adapters

Implementation notes:

- Start with interfaces and adapter implementations; do not move SQL yet unless a tiny move is needed to avoid duplicate semantics.
- Preserve exact API/CLI responses.
- Keep store/query names semantic: `PantryItemStore`, `PantryContentsQuery`, `RecipeStore`, `RecipeCatalogQuery`, `SetupStatusQuery`.
- Avoid generic `Repository<T>` abstractions.

Acceptance criteria:

- Each domain package has a semantic persistence interface for its current public action/query needs.
- Existing action behavior is unchanged.
- Tests prove actions depend on the domain seam, not directly on `createDatabaseClient()`.
- Existing database integration tests still cover SQL constraints and joins.
- No new product commands, routes, or product behavior are introduced.

Proof requirements:

- BDD scenario first for each migrated action/query: given the same input/context, the public result is identical through the new seam.
- RED evidence before implementation: action cannot be constructed/executed using the new seam, or enforcement catches the old direct client path.
- GREEN evidence after implementation: behavior passes through the domain-owned seam.
- Pure action tests may use in-memory seam fakes for non-SQL behavior.
- SQL semantics must remain covered by real-Postgres tests.
- `bun run test -- --projects=<touched packages>` or the repo's equivalent Nx target.
- `bun run check` before merge.

Real Postgres requirement:

- Required for any moved SQL, joins, constraints, transaction behavior, idempotency persistence, or migration changes.
- Not replaceable with mocks of `@repo/database`, Drizzle, or Postgres.

### Phase 2: move connection lifecycle to composition/runtime seams

Goal: remove action-level `createDatabaseClient()` calls.

Likely files to change:

- `packages/runtime/contracts/action-context.ts`
- `packages/runtime/actions/create-action-context.ts`
- `packages/runtime/actions/invoke-action.ts` if capability validation needs tightening
- `apps/api/src/*` composition/wiring files
- `packages/pantry/actions/*`
- `packages/recipes/actions/*`
- `packages/setup/actions/*`
- `packages/*/stores/*`
- `packages/*/queries/*`
- `scripts/enforce-database-boundaries.mjs`

Implementation notes:

- Prefer runtime-provided capabilities or explicit action factory dependencies over hidden singletons.
- Keep `createDatabaseClient()` in app composition roots or database-owned test harnesses.
- Make connection lifecycle visible and closeable for CLI/API tests and local dev.
- Preserve the documented local-dev API auth wiring exception unless a replacement is implemented in the same phase.

Acceptance criteria:

- No `packages/*/actions/*` file imports `@repo/database/client`.
- No action handler constructs a database client or driver.
- API/CLI public behavior remains unchanged.
- Enforcement fails if a new action imports `@repo/database/client` or raw database drivers.
- Runtime context/capability naming makes persistence dependencies explicit.

Proof requirements:

- BDD scenario first in enforcement tests for a new forbidden action-level DB client import.
- RED evidence: the fixture is not caught before the enforcement tightening.
- GREEN evidence: the fixture is caught after tightening.
- Action tests prove injected stores/queries are used.
- API route tests prove the app wiring still invokes the same behavior.
- `bun run enforce:db-boundaries`
- `bun run enforce:boundaries`
- `bun run check`

Real Postgres requirement:

- Required for route/action tests that claim persistence behavior is unchanged.
- Use `@repo/database/testing/*` isolated real Postgres helpers.

### Phase 3: split read/query seams from mutation actions

Goal: make the read/write split visible without breaking API/CLI users.

Likely files to change:

- `packages/pantry/queries/*`
- `packages/pantry/projections/*` if a named projection earns its existence
- `packages/recipes/queries/*`
- `packages/setup/queries/*`
- `apps/api/src/routes/*`
- `apps/api/src/routes/routes.ts`
- `apps/cli/src/cli.ts`
- `packages/action-intent/*` only if contracts need clarification
- `docs/architecture/package-taxonomy.md`

Implementation notes:

- Keep mutations as actions: pantry item create/consume/remove, recipe create, setup bootstrap if it mutates local setup state.
- Move read-only behavior to query/projection seams: pantry contents/cookable/status/guide/entry, recipe list/show/check if non-mutating, setup status.
- API routes may expose the same URLs while internally calling query handlers instead of action definitions.
- Existing read actions can remain as compatibility wrappers during migration, but must be marked transitional.

Acceptance criteria:

- Every public API route is classified as mutation action or read query/projection.
- Mutating routes invoke kernel-executed actions.
- Read routes invoke query/projection seams and do not require fake idempotency keys.
- CLI output for existing commands is unchanged unless a separate deprecation plan is approved.
- Tests document the classification.

Proof requirements:

- BDD route scenario first for one representative mutation and one representative read.
- RED evidence: route classification or query seam is absent before the change.
- GREEN evidence: route uses the intended seam after the change.
- Real API/CLI tests prove current command behavior remains stable.
- `bun run check`

Real Postgres requirement:

- Required for read queries that hit persisted pantry/recipe/setup state.
- Not required for pure formatter or route classification tests.

### Phase 4: canonical CLI surface consolidation

Goal: keep the daily-use CLI small while preserving debug/deep inspection paths during transition.

Likely files to change:

- `apps/cli/src/cli.ts`
- `apps/cli/src/cli.test.ts`
- `apps/api/src/routes/*` only if deprecated routes need diagnostic labels
- `docs/product/*` command docs if they reference canonical surfaces
- `docs/architecture/*` command-surface notes

Implementation notes:

- Make `fond pantry cook` the canonical entry for read-only pantry cooking guidance.
- Keep deep commands available only if tests/docs mark them as diagnostic or implementation-detail commands.
- Do not remove commands until there is an explicit compatibility/deprecation notice and tests proving the canonical command covers the needed user outcome.
- Terminal output should be compact and operational, not a dump of every internal card.

Acceptance criteria:

- Help text clearly distinguishes canonical commands from diagnostic/deep commands, or hides deep commands from primary help.
- `fond pantry cook` provides the stable entry card without requiring users to know `status guide` or `status entry` internals.
- Existing deep commands either remain compatible or have an approved deprecation path.
- No product feature is added; this is surface consolidation only.

Proof requirements:

- BDD CLI help/command scenario first.
- RED evidence: current help exposes implementation sprawl as primary product surface.
- GREEN evidence: canonical help/entry behavior matches the new expected surface.
- CLI tests use fetch stubs for adapter/format behavior and do not import database.
- API-backed smoke test may be added only if it uses local dev services and is scoped.
- `bun run check`

Real Postgres requirement:

- Not required for CLI help/format tests.
- Required for any claim that canonical command output matches persisted food state through the API.

### Phase 5: tighten governance and remove transitional exceptions

Goal: make the A-range architecture enforceable by default.

Likely files to change:

- `scripts/enforce-database-boundaries.mjs`
- `scripts/enforce-package-boundaries.mjs`
- `scripts/enforce-repository-shape.mjs`
- `scripts/enforce-*.test.ts`
- `docs/development/database.md`
- `docs/architecture/package-taxonomy.md`
- This ADR, if phase status tracking is added

Implementation notes:

- Remove direct-action DB-client allowlists after all action files comply.
- Add package-shape checks for domain store/query directories only where domain packages already earned those seams.
- Ensure tests cannot mock `@repo/database`, Drizzle, or raw Postgres for SQL semantics.
- Keep exceptions narrow and documented. No blanket `packages/*` allowlists.

Acceptance criteria:

- `createDatabaseClient()` is only imported from approved composition roots, database package code, or database test harnesses.
- New domain semantic queries cannot be added to `packages/database/queries/*` without an explicit approved exception.
- Boundary errors point developers to the right owning package and this ADR.
- `bun run check` includes the tightened gates.

Proof requirements:

- BDD enforcement fixtures for allowed and disallowed cases.
- RED evidence before each gate tightening.
- GREEN evidence after each gate tightening.
- `bun run enforce:shape`
- `bun run enforce:boundaries`
- `bun run enforce:db-boundaries`
- `bun run enforce:no-db-mocks`
- `bun run check`

Real Postgres requirement:

- Not required for static enforcement.
- Still required for any persistence behavior claim included in the same PR.

## Migration and safety strategy

1. Use compatibility wrappers.
   Move call sites behind new domain seams before moving SQL. Keep public API routes and CLI output stable while internals change.

2. Move one bounded context at a time.
   Start with pantry because it is the primary Fond daily-use path and has the most visible direct DB-client usage. Then recipes. Then setup/local-dev.

3. Keep mutation and read migrations separate.
   Do not combine action dependency injection with CLI surface consolidation in the same PR unless the diff is trivial.

4. Prefer additive seams before destructive removals.
   Add store/query interfaces, prove behavior, then remove old imports and tighten enforcement.

5. Preserve Postgres as source of truth.
   No Supabase SDK, local Supabase stack, Zero source-of-truth behavior, or mocked SQL semantics may be introduced during remediation.

6. Keep rollback simple.
   Each phase should leave API routes and CLI commands stable. If a phase regresses, revert that phase without needing to revert unrelated product behavior.

7. Commit only after gates pass.
   No partial foundation commits with failing checks unless the branch explicitly records RED evidence before a GREEN commit in a TDD workflow. Main should only receive GREEN commits.

## Out of scope

- New product features.
- New recipes, grocery, meal-planning, health-coach, mobile, or cooking-session behavior.
- Full UI polish.
- Full Zero integration.
- Supabase SDK adoption or local Supabase stack.
- Replacing Postgres as source of truth.
- Generic repository frameworks or broad infrastructure rewrites.
- Removing public CLI/API commands without a compatibility/deprecation plan.
- Production deployment, infra mutation, or cloud configuration changes.

## A-range definition

Fond reaches A-range foundation when all of these are true:

- No action directly creates a DB client.
- Domain packages own their semantic stores/queries; `packages/database` owns SQL/client primitives and migrations.
- Mutations are clearly kernel-executed actions.
- Reads are clearly query/projection seams.
- API and CLI remain adapters and do not own business logic.
- Canonical CLI help surfaces the product spine rather than every implementation card.
- Zero is documented and treated as future sync/query infrastructure only.
- Enforcement gates prevent backsliding.
- Persistence claims are proven against real Postgres.
- Existing API/CLI behavior is preserved unless a separate product decision approves a change.

## Verification checklist for this ADR

- `git diff --check`
- Markdown/prose sanity check by reading the final document for broken headings, missing required sections, and accidental runtime instructions.
- `git status --short` shows only `docs/architecture/2026-05-07-fond-a-grade-foundation-remediation.md` before commit.
- No runtime code changed.
