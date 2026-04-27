# Harness Package Taxonomy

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
