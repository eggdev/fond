# Fond

Effect-native monorepo for a household-scoped application.

## Current Status

Early scaffold. The architecture and constitution set lives in-repo:

- [docs/architecture/2026-04-20-fond-architecture-reference.md](docs/architecture/2026-04-20-fond-architecture-reference.md)
- [docs/architecture/2026-04-21-fond-architecture-reference.drawio.xml](docs/architecture/2026-04-21-fond-architecture-reference.drawio.xml)
- [docs/architecture/package-taxonomy.md](docs/architecture/package-taxonomy.md)
- [docs/constitutions/2026-04-20-architecture-constitution.md](docs/constitutions/2026-04-20-architecture-constitution.md)
- [docs/constitutions/2026-04-20-enforcement-constitution.md](docs/constitutions/2026-04-20-enforcement-constitution.md)
- [docs/constitutions/2026-04-20-verification-constitution.md](docs/constitutions/2026-04-20-verification-constitution.md)
- [docs/constitutions/2026-04-20-testing-constitution.md](docs/constitutions/2026-04-20-testing-constitution.md)
- [docs/development/git-workflow.md](docs/development/git-workflow.md)
- [docs/development/local-dev.md](docs/development/local-dev.md)
- [docs/observability/otel.md](docs/observability/otel.md)

The repo shape prioritizes package taxonomy, adapter-only apps, and NX boundary setup before feature slices.

The first canonical vertical slice is in place:

- `packages/session/actions/session-whoami.ts`
- `apps/api/src/http/create-hono-api-app.ts`
- `apps/api/src/routes/routes.ts`
- `apps/api/src/runtime/execute-api-action.ts`

## Tech Stack

- **Runtime:** Bun + Effect
- **API:** Hono on Bun
- **Database:** Postgres + Drizzle ORM
- **Monorepo:** NX workspaces
- **Observability:** OpenTelemetry + structured JSON logs
- **Linting/formatting:** Oxlint + Oxfmt
- **Sync (planned):** Zero (Rocicorp)
- **Client (planned):** Expo 55 + expo-router

## Getting Started

```sh
bun install
bun run check          # lint + typecheck + test
bun run dev            # start dev servers
```

## Generators

Repo-local Nx generators live in `@repo/generators`:

```sh
./bin/nx generate @repo/generators:bounded-context --name=projects
./bin/nx generate @repo/generators:action --domain=session --name=refresh-session
./bin/nx generate @repo/generators:api-route --domain=session --name=refresh-session
./bin/nx generate @repo/generators:event --domain=session --name=session-refreshed
./bin/nx generate @repo/generators:projection --domain=session --name=session-summary
```

## Tooling Entrypoints

```sh
./bin/nx show projects
./bin/nx run @repo/runtime:test
./bin/check
./bin/nx run @repo/api:dev
./bin/reset-workspace
```

`@repo/api:dev` starts the Bun/Hono API through `portless` at `https://api.fond.localhost`. Use `PORTLESS=0 ./bin/nx run @repo/api:dev` to bypass the local proxy.

## Observability

`@repo/observability` owns structured logs and provider-neutral OpenTelemetry wiring. OTEL export is disabled by default; set exporters to `console` for local diagnostics or `otlp`/`otlp-http` with a matching endpoint for a collector.

## Query Params

Query param parsing is a seam in `@repo/transport`, built on `nuqs/server`. Projects define route-local query parser files and load them through `@repo/transport/services/transport-query-params`.

## Import Strategy

Repository code uses direct TypeScript path aliases: packages use `@repo/<package>/<file>`, and app-internal code uses the local `@/<file>` alias. No barrel exports, no relative imports.
