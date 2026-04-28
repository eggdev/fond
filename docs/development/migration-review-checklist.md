# Migration Review Checklist

This checklist applies to every PR that adds or modifies a Drizzle migration in `packages/database/migrations/`. It is a docs-only gate — no CI automation. Reviewers should verify each item before approving.

## Schema change

- [ ] Migration covers exactly one cohesive schema change (no unrelated bounded contexts mixed).
- [ ] Generated SQL has been reviewed — not just the Drizzle schema diff.
- [ ] Destructive changes (drop column, drop table, type narrowing) have explicit PR review notes explaining the impact and any required backfill.

## Constraints and indexes

- [ ] Foreign keys, unique constraints, and not-null columns are intentional and documented.
- [ ] New indexes reference a named product query or feature — no speculative indexes.
- [ ] Unique constraints account for soft-deleted rows if soft deletes are in use on the table.

## Data safety

- [ ] Backfill strategy is documented if the migration adds a not-null column to a populated table.
- [ ] Lock impact is noted for large tables (e.g., `ALTER TABLE` on a table with >100k rows).
- [ ] Default values are safe and explicit — no implicit database-engine defaults for business columns.

## Tenant scoping

- [ ] New domain tables include a `household_id` foreign key (unless they are documented cross-tenant tables like `users` or `local_sessions`).
- [ ] Query patterns for new tables accept household context and scope results.

## Rollback

- [ ] A reverse migration or rollback strategy is described in the PR (even if it is "drop the new table").
- [ ] The rollback does not destroy data that other migrations depend on.

## Cross-references

- Database governance: [docs/development/database.md](./database.md)
- Drizzle config and schema: `packages/database/`
- Identity schema (EGG-91): `packages/database/schema.ts`
