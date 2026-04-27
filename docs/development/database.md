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

## Production Postgres

When production Supabase Postgres is introduced, treat Supabase as hosted Postgres. Migrations should run through Drizzle against the direct database connection, not through the Supabase SDK.

Use `DIRECT_DATABASE_URL` for production migration jobs. The Drizzle config prefers `DIRECT_DATABASE_URL`, then `DATABASE_URL`, then the local Docker URL. App runtime configuration should continue to use `DATABASE_URL`.

## Migration Review

Segment migrations by one cohesive schema change. Do not mix unrelated bounded contexts in the same migration.

Review generated SQL before applying it. Destructive changes, backfills, locks, indexes, and constraint changes need explicit review notes in the PR.

Identity, household, pantry, and auth schema work is intentionally out of scope for EGG-89. Leave TODO notes for those requirements until their owning tasks implement them.
