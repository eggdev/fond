# Migrations

A migration changes a stored shape. Once it reaches `main`, it never changes.
To change the shape again, write a new migration. See
[two-way and one-way doors](../../principles/two-way-doors.md).

## Where migrations live

Migration `.sql` files live in a folder named `migrations` under `apps/`,
`features/` or `packages/`. The check below finds them by that name, so the
folder needs no configuration.

Effect's SQL `Migrator` (`effect/sql/Migrator`, called by `migratePackage` in
`packages/sync/service/migrations.ts`) runs each package's migrations. Each
migration is a numbered `<NNNN>_<name>.sql` file in `repo/migrations/`, and
`repo/schema.ts` holds the `Schema` row decoders for those tables.

| Task               | Command                                                                                                                               |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| Make a migration   | Add the next `<NNNN>_<name>.sql` file in `packages/<package>/repo/migrations/` and update `repo/schema.ts`.                           |
| Apply migrations   | Start the API. `apps/api/src/server.ts` runs them first.                                                                              |
| Register a package | The `package` generator writes its `migrate` in `runtime/server.server.ts`. `nx sync` lists the package in `apps/api/src/packages.ts` |

The API runs the sync tables first, then each package's migrations, by package
name (`packages/identity` runs BetterAuth's native SQLite migrations when
`AuthBetterAuth` starts). A package owns its tables: `repo/` is private to it,
so no migration needs the table of another package. Each package tracks applied
migrations in `__migrations_<package>` inside a SQLite transaction, so
concurrent starts apply each migration once.

<!-- kickoff: The command that dry-runs a migration against a copy of production data. -->

## Numbered SQL migrations

Write each new schema change as a new `<NNNN>_<name>.sql` file in
`repo/migrations/` with the next 4-digit prefix. The `record` generator writes
the initial table migration when adding a record to a package with `repo/`.

`check-db` runs in `validate`, in the pre-push hook and in CI. For each package
with a `repo/migrations/` directory, it rejects:

- An entry in `repo/migrations/` (other than `.gitkeep`) that is not a
  `<NNNN>_<name>.sql` file, or two files sharing the same 4-digit prefix.
- An empty migration file or SQL that SQLite rejects on a fresh in-memory
  database.

## The check of merged migrations

`check-migrations` compares the working tree with a base commit on `main`. It
rejects a change, a rename or a deletion of a migration that the base has. A new
migration passes. It runs in `validate`, in the pre-push hook and in CI.

| Where      | Base                                                       |
| ---------- | ---------------------------------------------------------- |
| Local      | The merge base with `origin/HEAD`, else with `origin/main` |
| CI, PR     | The PR's target branch                                     |
| CI, `main` | The commit before the push                                 |

When `check-migrations` fails, restore the merged migration and write a new one.
The check allows deleting merged migrations only when a package drops
`drizzle.config.ts` or switches its migration dialect. `migrationToolChanged` in
`tools/check-migrations.ts` implements this escape hatch for the
Drizzle-to-Effect SQL move.

## One-way migrations

A migration waits for the owner only when its SQL can lose data: it drops,
empties, deletes or retypes stored data. `.clutch/risk.yaml` names those lines.
Any other migration merges on proof.

Rehearse a one-way migration on a preview with seed data before it merges, and
attach the difference before and after to the PR. See
[seed data](./seeding.md) and [previews](./previews.md).
