# Fond Quality Gates

This page records which first-pantry-slice quality gates are executable today and which remain reviewer/planning checks.

## Executable in `bun run check`

`bun run check` delegates to `bun run lint`, `bun run typecheck`, and `bun run test`.

`bun run lint` currently runs these repo-owned gates:

- `bun run enforce:shape` — blocks barrel files under `apps/` and `packages/`.
- `bun run enforce:boundaries` — enforces package-kind import rules from package metadata.
- `bun run enforce:db-boundaries` — blocks raw Postgres/Drizzle/hosted DB client imports outside `packages/database/` and blocks direct `@repo/database` imports outside approved seams.
- `bun run enforce:no-db-mocks` — blocks obvious mocks/spies of Postgres, Drizzle, hosted DB clients, and `@repo/database` in committed tests.
- `bun run enforce:no-focused-tests` — blocks committed `describe.only`, `it.only`, `test.only`, `describe.skip`, `it.skip`, and `test.skip` in Bun test files.
- `bun run format:check` — runs Oxfmt in check mode.
- `bun run lint:code` — runs Oxlint with denied warnings.

The enforcement scripts support targeted negative fixtures through `FOND_ENFORCE_ROOT=<fixture-root> bun run <gate>`. Fixtures live under `scripts/enforcement-fixtures/` and are not production code. Each static gate that protects a foundation boundary should have a `scripts/enforce-*.test.ts` BDD fixture test proving both the current repo pass case and at least one negative fixture.

Generator templates are also part of the governance surface. When a generator creates a domain action/query/projection slice, its tests should assert that the generated files use BDD names, direct `@repo/*/...` file imports, no package-root exports, and no direct database access unless the generator is explicitly for a persistence adapter.

## Planned/reviewer-only for the first pantry slice

These are still human/reviewer checks until package metadata or runtime contracts exist:

- Food/platform boundary enforcement beyond the existing package-kind matrix. The current package metadata has no `domain:food` or platform-domain taxonomy to enforce without inventing a broader model.
- Pantry CLI behavior gates. Pantry action/API behavior now has targeted tests; CLI adapters are still intentionally absent.
- Household isolation and real Postgres pantry persistence checks. These belong in the pantry persistence and action tasks, not in this gate-only slice.
