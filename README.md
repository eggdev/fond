# Harness

Effect-native monorepo harness for bounded-context business applications.

## Current status

This repo is in scaffold stage. The canonical architecture and constitution set now lives in-repo:

- [docs/architecture/2026-04-20-harness-design-wip.md](/Users/clyde/dev/harness/docs/architecture/2026-04-20-harness-design-wip.md)
- [docs/architecture/2026-04-21-harness-architecture-reference.drawio.xml](/Users/clyde/dev/harness/docs/architecture/2026-04-21-harness-architecture-reference.drawio.xml)
- [docs/architecture/package-taxonomy.md](/Users/clyde/dev/harness/docs/architecture/package-taxonomy.md)
- [docs/constitutions/2026-04-20-architecture-constitution.md](/Users/clyde/dev/harness/docs/constitutions/2026-04-20-architecture-constitution.md)
- [docs/constitutions/2026-04-20-enforcement-constitution.md](/Users/clyde/dev/harness/docs/constitutions/2026-04-20-enforcement-constitution.md)
- [docs/constitutions/2026-04-20-verification-constitution.md](/Users/clyde/dev/harness/docs/constitutions/2026-04-20-verification-constitution.md)
- [docs/constitutions/2026-04-20-testing-constitution.md](/Users/clyde/dev/harness/docs/constitutions/2026-04-20-testing-constitution.md)
- [docs/development/git-workflow.md](/Users/clyde/dev/harness/docs/development/git-workflow.md)
- [docs/development/local-dev.md](/Users/clyde/dev/harness/docs/development/local-dev.md)
- [docs/observability/otel.md](/Users/clyde/dev/harness/docs/observability/otel.md)

Scaffolding and enforcement work should stay aligned with those documents. The current repo shape intentionally prioritizes package taxonomy, adapter-only apps, and NX boundary setup before any feature slices are introduced.

The first canonical vertical slice is now in place:

- `packages/session/actions/session-whoami.ts`
- `apps/api/src/http/create-hono-api-app.ts`
- `apps/api/src/routes/routes.ts`
- `apps/api/src/runtime/execute-api-action.ts`

This path proves Hono-owned routing on Bun, transport request mapping, auth resolution, runtime context assembly, and action execution without moving business logic into the app layer. The API app registers the canonical route table directly with Hono and delegates matched requests into the adapter action executor so future generators have a stable shape to target.

## Generators

Repo-local Nx generators now live in `@repo/generators`.

- `./bin/nx generate @repo/generators:bounded-context --name=projects`
- `./bin/nx generate @repo/generators:action --domain=session --name=refresh-session`
- `./bin/nx generate @repo/generators:api-route --domain=session --name=refresh-session`
- `./bin/nx generate @repo/generators:event --domain=session --name=session-refreshed`
- `./bin/nx generate @repo/generators:projection --domain=session --name=session-summary`

These generators now cover the first stable template path:

- bounded-context package scaffolds
- action + contract scaffolds
- domain action + canonical `apps/api` route wiring + adapter behavior test
- event contract scaffolds
- projection + view-contract scaffolds

Query param parsing is now a harness seam in `@repo/transport`, built on `nuqs/server`.
Projects should define route-local query parser files and load them through `@repo/transport/services/transport-query-params`, rather than hand-parsing `request.query`.

Package manifests are not used as public API registries. Repository code uses direct TypeScript path aliases: packages use `@repo/<package>/<file>`, and app-internal code uses the local `@/<file>` alias.

## Observability

`@repo/observability` owns structured logs and provider-neutral OpenTelemetry wiring. OTEL export is disabled by default with `OTEL_TRACES_EXPORTER=none` and `OTEL_METRICS_EXPORTER=none`; set either exporter to `console` for local diagnostics or `otlp`/`otlp-http` with the matching OTLP endpoint for a collector.

The API app initializes OTEL in `apps/api/src/start.ts` before loading application modules, registers Node auto-instrumentations when the SDK is enabled, wraps requests in `api.request` spans, and injects an OTEL-backed `ActionTracer` into action execution. Structured JSON logs still run independently of any OTEL collector.

## Tooling entrypoints

Repo-local command entrypoints live in `bin/`. They are the canonical way to run pinned workspace tooling and they are intended to grow with the template for generators and maintenance tasks.

- `./bin/nx show projects`
- `./bin/nx run @repo/runtime:test`
- `./bin/check`
- `./bin/nx run @repo/api:dev`
- `./bin/reset-workspace`

`bin/nx` keeps the daemon enabled, but forces Nx onto the workspace-local implementation path so it does not pull `nx@latest` in the background. If the daemon ever gets stale, use `./bin/reset-workspace` rather than falling back to `NX_DAEMON=false`.

`@repo/api:dev` starts the Bun/Hono API through `portless` at `https://api.harness.localhost`. Use `PORTLESS=0 ./bin/nx run @repo/api:dev` when the local proxy should be bypassed.
