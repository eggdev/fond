# Fond Package Taxonomy

**Date:** 2026-04-22  
**Status:** Initial scaffold plan aligned to the constitutions

This document records the exact first-pass package and app directories created in the repository before any feature slices.

## Package Kinds

Every package declares one of:

- `runtime`
- `client-runtime`
- `capability`
- `domain`
- `ui`
- `testing`
- `app`
- `config`

## Initial Package Directories

These directories are the agreed first scaffold:

```text
packages/
  action-intent/      # runtime
  auth/               # capability
  cache/              # capability
  database/           # runtime
  generators/         # config
  notifications/      # capability
  observability/      # runtime
  outbox/             # runtime
  payments/           # capability
  runtime/            # runtime
  session/            # domain
  sync-client/        # client-runtime (Zero-backed)
  testing/            # testing
  transport/          # capability
  typescript-config/  # config
  ui/                 # ui
apps/
  api/                # app
  cli/                # app
  client/             # app
```

## Current Scope Notes

- `packages/generators` is a tooling-only `config` package that hosts the repo-local Nx generators.
- `packages/session` is the first bounded-context domain package and currently owns the canonical `session.whoami` slice.
- No generic `shared`, `core`, or `constants` package is introduced.
- `apps/api` now contains a thin adapter path for `GET /session/whoami`; business logic remains in package actions, with route dispatch and action execution helpers extracted into app-internal adapter modules.
- Zero stays in `client-runtime` via `packages/sync-client`, not in the universal runtime layer.

## Intended Next Domain Scaffold

When the first bounded context is introduced, it should be added as its own first-class package and follow:

```text
packages/<bounded-context>/
  actions/
  contracts/
  domain/
  events/
  policies/
  projections/
  queries/
  stores/
  tests/
```

Cross-package imports must target direct files with `@repo/*` aliases and never use relative imports or broad package-root imports. App-internal imports should use the local `@/*` alias instead of importing the app through `@repo/<app>/*`.

## Foundation Slice Template

Future foundation slices should follow the current A-grade pattern instead of copying older transitional actions:

1. Start with a BDD test or enforcement fixture that fails for the boundary you are tightening.
2. Keep apps as adapters: API routes parse/map/invoke; CLI commands call the API and format terminal output.
3. Keep domain behavior in `packages/<bounded-context>/actions`, `queries`, `stores`, `projections`, and `contracts`.
4. Keep database client construction in `packages/database/*`, approved app composition roots, real-Postgres test harnesses, or a narrow package-local persistence adapter such as `packages/pantry/persistence/pantry-item-create-store.ts`.
5. Do not add package-root exports, relative cross-directory imports, database mocks, focused/skipped tests, or semantic domain queries under `packages/database/queries/*` for new work.

Repo-local generators should emit BDD-style tests and direct file imports so new agents start inside these boundaries by default.
