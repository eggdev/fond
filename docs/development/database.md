# Database Development

Fond local development uses plain Docker Postgres. Supabase is reserved for future production Postgres hosting only; do not add the Supabase SDK or a local Supabase stack for database work.

## Local Postgres

Start the local database from the repository root:

```sh
docker compose up -d postgres
```

The local app and migration URL is:

```sh
DATABASE_URL=postgresql://fond:fond@localhost:5432/fond
```

Stop the container with:

```sh
docker compose down
```

Remove local database state only when you intentionally want a clean database:

```sh
docker compose down --volumes
```

## Drizzle Migrations

`packages/database` owns the Drizzle configuration and migration output:

- Config: `packages/database/drizzle.config.cjs`
- Schema entrypoint: `packages/database/schema.ts`
- Migrations: `packages/database/migrations`

Drizzle migrations are the source of truth. Do not use `push`-style schema mutation as a substitute for reviewed migrations.

EGG-89 keeps this package schema-light but installs Drizzle dependencies now so migration commands are verified in CI/local checks. Add tables only with reviewed migrations.

Run migration commands from the repository root:

```sh
bun run db:generate -- --name add-example-table
bun run db:check
DATABASE_URL=postgresql://fond:fond@localhost:5432/fond bun run db:migrate
```

## Database Client (EGG-93)

Runtime code uses a typed Drizzle client created by `packages/database/client.ts`. The client is a factory function — it does **not** connect at import time.

```ts
import { createDatabaseClient } from "@repo/database/client";

const { db, close } = createDatabaseClient();
// Uses DATABASE_URL from the environment by default.

// Use the Drizzle query builder:
// const rows = await db.select().from(households);

// Shut down connections when done (CLI tools, tests, graceful shutdown):
await close();
```

You can also pass an explicit connection string and pool options:

```ts
const { db, close } = createDatabaseClient({
  connectionString: "postgresql://fond:fond@localhost:5432/fond",
  maxConnections: 5,
  idleTimeout: 30,
  connectTimeout: 15,
});
```

### Client non-goals

- No singleton or global client instance — callers manage their own lifecycle.
- No Supabase SDK dependency.
- No repository layer — domain queries belong in future task-specific modules.

## Database Governance

This section captures how the database governance doctrine applies concretely to Fond.

### Drizzle schema is the source-linked representation

`packages/database/schema.ts` defines Fond's database shape. Migrations are auto-generated from schema changes and committed to `packages/database/migrations/`. Review generated SQL before merge — destructive changes, backfills, and index additions need explicit PR review notes.

### Household scope is mandatory for domain rows

Every pantry, recipe, inventory, and domain-specific row belongs to a household. Tables that exist above the tenant boundary (e.g. `users`, `local_sessions`) are documented exceptions. The `household_memberships` join enforces the user-to-household relationship. Query APIs must accept household context and scope results accordingly.

### Database constraints enforce invariants

Unique constraints, foreign keys, and not-null columns are the last line of defense. TypeScript validation is not sufficient alone. Current examples: `users.external_id` unique-when-set, `household_memberships` unique on `(household_id, user_id)`.

### All DB access through the database package seam

Runtime code uses `createDatabaseClient()` from `packages/database/client.ts`. No ad hoc connection or pool creation in other packages. Domain packages receive the client through the runtime layer.

`packages/pantry` is migrating one slice at a time toward domain-owned persistence seams. `pantry.item.create` is the current approved pattern: the action owns behavior and receives a package-local store dependency; `packages/pantry/persistence/pantry-item-create-store.ts` is the narrow adapter that creates a database client and delegates to database primitives. Older pantry/setup/recipe actions still have documented transitional direct-client exceptions and must not be copied for new work. New or touched slices should add a package-local `stores/`, `queries/`, `persistence/`, or `projections/` seam before touching `@repo/database/*`.

The API app has one local-dev session wiring exception: `apps/api/src/main.ts` may wire `createLocalSessionResolveAuth` to `findActiveLocalSession` using `createDatabaseClient` when `FOND_API_ALLOW_LOCAL_DEV_AUTH=1` and the API binds to a local host. This matches the Local Session Resolver architecture below: auth stays database-free, database query semantics stay in `packages/database`, and the app layer composes the two for local CLI development only.

Other app/domain code still must not import database clients, drivers, schema, or ad hoc SQL.

### Real Postgres for database tests — no DB mocks

Tests that exercise SQL semantics, constraints, joins, transactions, or migrations run against real Postgres (local Docker). Pure mappers and query-shape helpers can be unit-tested without a database connection.

Tests outside `packages/database` may use database-owned helpers under `@repo/database/testing/*` to create isolated local Postgres databases. They must not import raw Postgres, Drizzle drivers, or schema directly.

### OTEL-first database action evidence

Database actions will be OTEL-instrumented with operation names, timings, and failure classification. Uninstrumented database calls are invisible calls. This aligns with the observability model documented in `docs/observability/otel.md`.

### Transaction boundaries are declared

Multi-write business actions declare transaction boundaries through the kernel action model. No implicit multi-statement commits.

### Pantry item create idempotency boundary

`pantry.item.create` records the runtime idempotency key in its action result with scope `{ actionName, actorId, householdId }` and `persistence: "runtime-local"`. The runtime currently enforces key presence and action-context key matching only. Persistent replay storage keyed by action/actor/household/idempotency key is deferred; duplicate process-level retries are not replayed from Postgres yet.

### Soft deletes for sync/pubsub/audit rows

Soft deletes and tombstones are likely needed for Fond's future local sync, pub/sub, and offline reconciliation features. When introduced, they require: a marker/timestamp column, active-row query conventions, uniqueness strategy accounting for deleted rows, and an eventual retention policy. Do not add `deleted_at` columns without these semantics.

### Indexes map to named queries

Add indexes to serve named product queries, not as speculative optimization. Reference the query pattern or feature in the migration PR.

### Projections earn their way in

Start with direct queries. Add projections or read models only when a named product query's complexity earns the indirection.

### RLS is opt-in only

Row-Level Security is not used by default in Fond. Tenant safety comes from schema shape, query APIs, auth context, tests, and review gates.

## Production Postgres

When production Supabase Postgres is introduced, treat Supabase as hosted Postgres. Migrations should run through Drizzle against the direct database connection, not through the Supabase SDK.

Use `DIRECT_DATABASE_URL` for production migration jobs. The Drizzle config prefers `DIRECT_DATABASE_URL`, then `DATABASE_URL`, then the local Docker URL. App runtime configuration should continue to use `DATABASE_URL`.

## Migration Review

Segment migrations by one cohesive schema change. Do not mix unrelated bounded contexts in the same migration.

Review generated SQL before applying it. Destructive changes, backfills, locks, indexes, and constraint changes need explicit review notes in the PR.

See the full [Migration Review Checklist](./migration-review-checklist.md) for the per-PR review gate.

Pantry and auth schema work is intentionally out of scope for EGG-89. Leave TODO notes for those requirements until their owning tasks implement them.

## Identity Schema (EGG-91)

The identity schema provides the foundation for multi-household tenancy and local CLI identity selection. It lives in `packages/database/schema.ts` and contains:

- **households** — Top-level tenant. Every user-facing record belongs to exactly one household.
- **users** — A person, independent of any household. Has a nullable `external_id` slot (unique when set) for a future auth provider subject.
- **household_memberships** — Many-to-many join with a `role` text field. Unique on `(household_id, user_id)`.
- **local_sessions** — CLI convenience record storing the currently-selected household + user context. Not a production auth session.

### Identity non-goals

- No OAuth, password, login, or auth provider integration. `external_id` is a reserved seam.
- No Supabase SDK dependency.
- No pantry, recipe, or inventory tables.
- No CLI commands — the CLI will consume `local_sessions` in a later task.
- No action/event/outbox runtime tables.

## Household Context Runtime Seam (EGG-92)

The runtime carries an optional `HouseholdContext` in the auth layer so actions can require both actor and household selection. This is a contract-only seam — no database resolution or session commands are implemented yet.

Key files:

- `packages/auth/contracts/household-context.ts` — `HouseholdContext` type (`householdId`, `role`).
- `packages/auth/contracts/auth-context.ts` — `AuthContext.household?` optional field.
- `packages/auth/policies/require-household-context.ts` — Policy helper that fails if household context is absent.
- `packages/session/contracts/session-whoami-result.ts` — `SessionWhoamiResult.household?` propagated to callers.

### How to use

Actions that require a selected household call `requireHouseholdContext(ctx.auth)`. It returns the `HouseholdContext` on success or fails with an `ApplicationProblemError` (code: `auth.missing_household_context`).

Actions that work without a household (e.g. session selection flows) simply ignore the field — it remains optional at the `AuthContext` level.

### Household context non-goals

- No database client or query to resolve household from a session token.
- No CLI `session select` command.
- No pantry actions consuming the household context yet.

## Local Session Resolver (EGG-96)

The local session resolver provides CLI auth by querying the `local_sessions` table for the active session context. It has two layers:

### Database query: `packages/database/queries/find-active-local-session.ts`

`findActiveLocalSession(db, options?)` queries `local_sessions` joined to `users`, `households`, and `household_memberships`. The membership join validates that the session's user actually belongs to the session's household (joined on both `user_id` and `household_id`).

Default behavior: returns the row with the most recent non-null `active_at`, limit 1. Optional `sessionId` or `label` narrows the search.

The function accepts the Drizzle `db` handle from `createDatabaseClient()` — it does not create its own connection.

```ts
import { createDatabaseClient } from "@repo/database/client";
import { findActiveLocalSession } from "@repo/database/queries/find-active-local-session";

const { db, close } = createDatabaseClient();
const session = await findActiveLocalSession(db);
// session is ActiveLocalSessionRow | undefined
await close();
```

### Auth adapter: `packages/auth/adapters/create-local-session-resolve-auth.ts`

`createLocalSessionResolveAuth(deps)` accepts an injected `findActiveSession` Effect and maps the result to a `ResolvedAuth`. The auth package does not depend on the database package — the wiring happens in the app layer.

- No active session → anonymous (provider: `"local-session"`)
- Valid session → authenticated user with household context
- Database error → propagated (not hidden as anonymous)

### Integration test gap

`findActiveLocalSession` exercises a 4-table join with ordering and filtering. These semantics should be validated against real Postgres. No integration test setup exists yet. When one is added, cover:

- Active session with valid membership resolves the full row.
- No active session (all `active_at` null) returns `undefined`.
- Session with missing membership (user not in household) returns `undefined` (inner join excludes it).
- Multiple active sessions returns the most recent.
- `sessionId` and `label` options narrow correctly.
