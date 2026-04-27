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
- No local session resolver — that is a separate task.

## Production Postgres

When production Supabase Postgres is introduced, treat Supabase as hosted Postgres. Migrations should run through Drizzle against the direct database connection, not through the Supabase SDK.

Use `DIRECT_DATABASE_URL` for production migration jobs. The Drizzle config prefers `DIRECT_DATABASE_URL`, then `DATABASE_URL`, then the local Docker URL. App runtime configuration should continue to use `DATABASE_URL`.

## Migration Review

Segment migrations by one cohesive schema change. Do not mix unrelated bounded contexts in the same migration.

Review generated SQL before applying it. Destructive changes, backfills, locks, indexes, and constraint changes need explicit review notes in the PR.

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
- No local session resolver implementation.
- No CLI `session select` command.
- No pantry actions consuming the household context yet.
