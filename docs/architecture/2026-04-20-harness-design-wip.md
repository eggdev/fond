# Harness Template — Design

**Date:** 2026-04-20
**Status:** Architecture direction locked; constitutions drafted before implementation
**Location:** `/Users/clyde/dev/harness`

## Decisions Locked In

| Decision                   | Choice                                                                                     | Version                     |
| -------------------------- | ------------------------------------------------------------------------------------------ | --------------------------- |
| Monorepo                   | Bun + NX                                                                                   | Bun 1.3.12, NX 22.6         |
| Package scope              | `@repo/*` with TypeScript path aliases                                                     | —                           |
| Import strategy            | Direct-to-file alias imports only. NO barrel exports. NX project graph for discoverability | —                           |
| Relative imports           | Forbidden in repository code and tests                                                     | —                           |
| API                        | Hono on Bun (dev and prod)                                                                 | Hono 4.12                   |
| Client                     | Expo 55 + expo-router                                                                      | SDK 55, RN 0.83, React 19.2 |
| CLI                        | Bun native                                                                                 | —                           |
| Database                   | Neon Postgres + Drizzle ORM                                                                | Drizzle 0.45                |
| Sync                       | Zero (Rocicorp) with expo-sqlite for RN                                                    | Zero 1.1                    |
| Observability              | OTEL (first-class, always on deployed)                                                     | —                           |
| Env validation             | @t3-oss/env-core per package                                                               | 0.13                        |
| Linting/formatting         | Oxlint + Oxfmt                                                                             | Oxlint 1.61, Oxfmt 0.46     |
| Enforcement                | Full stack from day one                                                                    | ���                         |
| Hosting (API + zero-cache) | Fly.io                                                                                     | —                           |
| Hosting (Postgres)         | Neon (managed, wal_level=logical)                                                          | —                           |
| Generators                 | NX generators (not Plop)                                                                   | —                           |
| Import boundaries          | Nx project tags + repo-owned harness gate + Oxlint restrictions                            | —                           |
| Runtime model              | Effect as the mandatory business runtime                                                   | —                           |
| Business organization      | Business-module-first, not app-first                                                       | —                           |
| Cross-module coordination  | Published actions first, events for reactions                                              | —                           |
| Action execution           | Thin shared kernel/runtime package                                                         | —                           |
| Transactions               | Declared per action, enforced by kernel                                                    | —                           |
| Event durability           | Persisted outbox/event log                                                                 | —                           |
| Client mutation model      | Typed action intents: `enqueue` (client) / `invoke` (API, CLI)                             | —                           |
| Client UX model            | Offline-first and optimistic by default                                                    | —                           |
| Projection strategy        | UI reads projections only; hybrid projection updates                                       | —                           |
| Agent docs                 | Canonical docs with agent-specific entrypoints/symlinks                                    | —                           |

## Infrastructure

### Deployment topology

```
Neon Postgres (managed, wal_level=logical)
    ���
    ├──── zero-cache (Fly.io Machine, NVMe volume)  ←── Client (WebSocket, reads)
    │         port 4848
    │
    ��──── Hono API (Fly.io Machine, Bun)             ←── Client (HTTP, mutations)
              port 3000                                    CLI (HTTP)
```

Two providers: Fly.io (compute) + Neon (database). No Cloudflare.
Hono on Bun instead of Workers. Same code, 2.4x throughput, no bundle limits,
direct Postgres connections (no Hyperdrive needed), unified process.env everywhere.

### Local dev (plug and play)

```
bun dev (one command via NX, starts everything)
    │
    ├── Hono API         → Bun hot reload, localhost:3000
    ├── zero-cache       → localhost:4848
    ├── Expo client      → Metro, localhost:8081
    └── Postgres         → docker compose up db, localhost:5432
```

One Docker container (Postgres with wal_level=logical). Everything else native Bun/Node.
Same code, same env vars, same behavior. No runtime adapters, no environment branching.

```yaml
# docker-compose.yml (local dev only)
services:
  db:
    image: postgres:17
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: harness
    command: ["postgres", "-c", "wal_level=logical"]
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
volumes:
  pgdata:
```

### Environment config (t3-oss, unified across all environments)

No runtime adapters needed. Everything uses process.env:

```typescript
// packages/database/keys.ts — works locally AND deployed, zero changes
export const keys = () =>
  createEnv({
    server: { DATABASE_URL: z.string().url() },
    runtimeEnv: process.env,
  });
```

Local: `DATABASE_URL=postgresql://postgres:postgres@localhost:5432/harness`
Deployed: `DATABASE_URL=postgresql://...@ep-xxx.neon.tech/neondb` (via fly secrets)

## Repository Structure

```
harness/
├── apps/
│   ├── client/           # Expo 55 + expo-router (Node runtime)
│   ├── cli/              # Bun CLI surface
│   ├── api/              # Hono API on Bun
│   └── example/          # Canonical vertical slice (delete when real features exist)
├── packages/
│   ├── typescript-config/ # Shared tsconfig bases
│   │   ├── base.json
│   │   ├── bun.json       # For API + CLI
│   │   ├── expo.json      # For Expo client
│   │   └── library.json   # For packages
│   ├── runtime/           # defineAction, invokeAction, ActionContext
│   ├── outbox/            # durable event records + dispatch
│   ├── observability/     # OTEL telemetry and structured logs
│   ├── database/          # Drizzle + Neon + tx helpers
│   ├── action-intent/     # shared ActionIntent contracts
│   ├── sync-client/       # Zero-backed client runtime
│   ├── auth/              # actor identity, session, consent, claims
│   ├── payments/          # capability package
│   ├── cache/             # capability package
│   ├── notifications/     # capability package
│   ├── transport/         # request/invocation/webhook helpers
│   ├── ui/                # rendering primitives and composition
│   ├── testing/           # shared harnesses only
│   ├── billing/           # example bounded-context package
│   └── projects/          # example bounded-context package
├── .claude/
│   ├── CLAUDE.md
│   ├── skills/
│   │   ├── create-action/
│   │   ├── create-primitive/
│   │   └── create-event/
│   ├── hooks/
│   │   └── pre-tool-use.sh
│   └── settings.json
├── .mcp.json              # NX MCP server config for Claude Code
├── docs/
│   ├── adr/
│   └── RULES.md
├── docker-compose.yml     # Local dev: Postgres only
├── package.json
├── nx.json
├── .oxlintrc.json
├── .oxfmtrc.json
├── scripts/
│   ├── enforce-package-boundaries.mjs
│   └── enforce-repository-shape.mjs
└── tsconfig.json
```

## Constitution Set

The harness now has a required constitution layer before implementation:

- [2026-04-20-architecture-constitution.md](/Users/clyde/dev/harness/docs/constitutions/2026-04-20-architecture-constitution.md) — architecture law and runtime model
- [2026-04-20-enforcement-constitution.md](/Users/clyde/dev/harness/docs/constitutions/2026-04-20-enforcement-constitution.md) — risk tiers, harness gate, lint/module-boundary enforcement
- [2026-04-20-verification-constitution.md](/Users/clyde/dev/harness/docs/constitutions/2026-04-20-verification-constitution.md) — required proof by change type and risk tier
- [2026-04-20-testing-constitution.md](/Users/clyde/dev/harness/docs/constitutions/2026-04-20-testing-constitution.md) — isolated testing constitution and mandatory test matrix

## Import Strategy

Hard rule: NO barrel exports. NO index.ts re-exports. NO relative imports. Direct-to-file only via TypeScript path aliases.

- `tsconfig` path aliases provide direct file access:
  ```json
  {
    "compilerOptions": {
      "paths": {
        "@repo/*": ["packages/*"]
      }
    }
  }
  ```
- Apps also define an app-local alias:
  ```json
  {
    "compilerOptions": {
      "paths": {
        "@/*": ["apps/api/src/*"],
        "@repo/*": ["packages/*"]
      }
    }
  }
  ```
- Preferred imports target the exact file or subpath needed:
  ```ts
  import { defineAction } from "@repo/runtime/actions/define-action";
  import { UserId } from "@repo/auth/domain/user-id";
  import { ProjectId } from "@repo/projects/domain/project-id";
  import { renameProject } from "@repo/projects/actions/rename-project";
  ```
- Relative imports are forbidden across the repository, including tests
- Tests should import the same alias/subpath entrypoints that production code uses
- Broad package-root imports should be avoided in favor of the specific file/subpath needed
- Repo shape should stay relatively flat so direct alias-to-file imports remain readable
- NX project graph provides agent discoverability
- NX MCP server (`nx_workspace`, `nx_project_details`) for agent file discovery
- `nx configure-ai-agents` generates CLAUDE.md and agent skills for the workspace
- No build step — raw TypeScript consumed by bundlers
- `moduleResolution: "Bundler"` across the board

## Package Design

Each package is its own NX project and must declare a package kind:

- `runtime`
- `client-runtime`
- `capability`
- `domain`
- `ui`
- `testing`
- `app`
- `config` for tooling-only packages

Bounded-context packages are first-class packages rather than folders under a generic `modules/` namespace.

Each bounded-context package follows the same pragmatic DDD shape:

```text
packages/<bounded-context>/
  domain/
  contracts/
  actions/
  policies/
  stores/
  events/
  projections/
  queries/
  tests/
```

Apps are delivery adapters:

- `apps/api` translates HTTP requests into `invokeAction(intent)`
- `apps/cli` translates commands into `invokeAction(intent)`
- `apps/client` enqueues intents, applies optimistic handlers, and renders projections

### Runtime and Action Model

The thin shared kernel in `@repo/runtime` is the mandatory execution boundary.

Every action declares:

- `name`
- `kind: "atomic" | "orchestrator" | "reactive"`
- `visibility: "public" | "internal"`
- `input`
- `output`
- `transactional`
- `capabilities`
- `handler`

Action handlers run as Effect programs and receive context from the Effect environment rather than from an explicit handler parameter.

Universal `ActionContext`:

- `actor`
- `auth`
- `request`
- `logger`
- `tracer`
- `clock`
- `idempotency`
- `emit`
- `capabilities` limited to the action's declared capability set

Transactional actions additionally receive:

- `tx`

`@repo/auth` owns actor identity, session, consent, claims, and on-behalf-of metadata.

`emit` is universal.
`tx` exists only for transactional actions.

Durable outbox records are the source of truth for post-commit event handling.
Event handlers that mutate MUST call actions rather than mutate state directly.

### Observability (packages/observability)

OTEL is first-class. Always on in deployed environments. Foundation for agent session observability.

- Dev: console.log with structured output for convenience
- Deployed: OTEL spans, always on, non-negotiable
- Long-term: agents access OTEL logs to understand their own sessions over time

### Sync (`@repo/sync-client` — Zero)

Zero is the sync engine. Supports React Native natively via expo-sqlite or op-sqlite.

- zero-cache runs on Fly.io (persistent process, NVMe volume, WebSocket port 4848)
- zero-cache connects directly to Neon Postgres for logical replication
- Client uses Zero's React hooks for reactive, optimistic, offline-capable state
- Two-endpoint architecture: Zero for reads (WebSocket), Hono API for writes (HTTP)
- UI reads projections only; it does not read authoritative write models
- Client writes typed action intents only; it does not mutate business truth directly
- `enqueueAction(intent)` is the client mutation primitive; API and CLI use `invokeAction(intent)`
- Optimistic handlers live in the client action/sync layer, not in UI components

### Key Constraints (enforced mechanically via harness gate + Oxlint + Nx tags)

- Capability access inside actions happens through declared `capabilities`, not ad hoc imports
- Event handlers that mutate must call actions
- Agent invocations require idempotency key
- Components import only: UI primitives, state hooks, action hooks
- Zero-backed sync behavior lives in `@repo/sync-client`
- Tests must validate public behavior through public seams, not internal file-level seams
- Tests may not mock internal `@repo/*` modules or internal relative files from the same package
- Apps may not own business logic
- Modules may not import another module's internals
- Cross-module coordination happens only through published actions and published domain events
- No business mutation path exists outside an instrumented action boundary
- Repo-owned harness-gate checks and Oxlint rules enforce the import and repo-shape subset of the above

## Enforcement Stack

### Layers (weakest → strongest)

1. **Agent operating docs** (`AGENTS.md`, `CLAUDE.md`, canonical constitution docs)
2. **preToolUse hooks** (.claude/hooks/) — block import violations before file is written
3. **Pre-commit** (Oxfmt + Oxlint) — formatting + lint, typecheck on changed files
4. **Nx tags + harness gate** — import rules enforced from project metadata and repo-owned checks
5. **Harness gate** — fail prohibited repo shapes and mutation-path malpractice
6. **Risk policy + CI** (GitHub Actions) — verification depth scales by risk tier
7. **Nightly** — mutation testing and drift detection on core action paths

### Ratchet Mode

Before first feature: snapshot every CI metric into baseline.
CI fails any PR that regresses a metric.

### Risk Policy

Risk policy determines verification depth. Harness gate determines legality.

- `R0` — docs/comments/non-executable metadata
- `R1` — localized presentation or isolated read-only changes
- `R2` — business-module logic, contracts, or projections
- `R3` — mutation flows, queue/reconciliation, outbox handlers, auth/policy, API/CLI mutation adapters
- `R4` — kernel/runtime, idempotency, transaction semantics, sync architecture, module boundaries, verification system

Every non-`R0` change must report:

- risk tier
- affected modules
- mutation paths touched
- checks run
- checks skipped
- architectural rules implicated

### Package-Kind Matrix

Strict by default: forbidden unless explicitly allowed.

Source code:

- `runtime -> runtime` allowed through public seams only
- `runtime -> auth` allowed where required by kernel execution
- `client-runtime -> runtime|capability` allowed through public seams only
- `client-runtime -> domain` allowed through explicit public action/projection/query seams only
- `capability -> runtime|capability` allowed through public seams only
- `capability -> domain|client-runtime` forbidden
- `domain -> runtime|capability|domain` allowed through public seams only
- `domain -> client-runtime|ui` forbidden
- `ui -> runtime|client-runtime|capability|domain|ui` allowed through public seams only
- `app -> runtime` allowed only through narrow public seams
- `app -> client-runtime|capability|domain|ui` allowed through public seams only
- `app -> ui` is the strongly preferred rendering path
- `testing` is forbidden in source code
- `config` is tooling-only and not a normal business dependency path

## Generators (NX built-in)

NX generators replace Plop. Graph-aware, MCP-discoverable by agents.

- `nx generate @repo/generators:bounded-context` — first-class bounded-context package scaffold
- `nx generate @repo/generators:action` — action + contract + behavior test
- `nx generate @repo/generators:api-route` — action + input contract + route query definition + canonical `apps/api` route wiring + adapter behavior test
- `nx generate @repo/generators:event` — event contract + behavior test
- `nx generate @repo/generators:projection` — projection + view contract + behavior test
- `nx generate @repo/generators:primitive` — UI component
- `nx generate @repo/generators:migration` — Drizzle migration

Skills wrap generators. Generators built alongside packages.

## Canonical Vertical Slice (apps/example/)

- One action: `ping` (returns timestamp + actor info)
- One event: `ping.completed`
- One CLI command: `bun cli ping`
- One API route: `GET /ping` via Hono
- One client component: renders ping via Zero hook + action hook
- Tests at each layer: unit (handler), integration (registry), E2E (surface)
- OTEL wired end-to-end
- Drizzle schema with migration
- Zero schema registered

New features: "build X shaped like the ping slice."

## CLAUDE.md + Skills

Agent files are adapter entrypoints, not competing sources of truth.

- Canonical instruction sources live under `docs/`
- `AGENTS.md` is the root operating manual and required reading entrypoint
- `CLAUDE.md` and other tool-specific files should be symlinks or thin wrappers to the same canonical content
- Skills wrap NX generators, but the skills session is deferred until the constitutions and runtime map are fully stable
- `nx configure-ai-agents` may generate workspace-aware agent config, but generated agent docs must preserve the canonical doc layout
- NX MCP server provides `nx_workspace`, `nx_project_details`, `nx_generators` tools

## Open Questions (resolve before first feature ticket)

- [ ] Permission model: coarse on action, finer per-resource — design the seam
- [ ] Background work runner: in-process queue or Fly.io Machine? Jobs as actions under synthetic actor
- [ ] Agent attribution in Zero: user-authored with agent metadata
- [ ] Auth mechanism: JWT? API keys? (can stub initially)
- [ ] Drizzle migration workflow for Neon
- [ ] Rate limiting: Hono middleware or action wrapper?
- [ ] Client error boundary strategy
- [ ] OTEL collector: self-hosted on Fly.io or managed service (Grafana Cloud, Axiom)?
- [ ] Runtime package names and exact public APIs
- [ ] Projection category rules: same-tx core projections vs async derived projections
- [ ] Dead-letter, replay, and projection rebuild policies
- [ ] Canonical module generator output and ownership rules
- [ ] Separate skills session for agent workflows and generator wrappers

## Build Sequence

1. Stand up monorepo shell (Bun, NX, workspaces, tsconfig, docker-compose)
2. Author constitution docs (`architecture`, `agent operations`, `enforcement`, `verification`, `testing`)
3. Lock runtime and package-kind map (`runtime`, `outbox`, `action-intent`, `sync-client`, `observability`, `database`, `auth`, `capability`, `ui`, bounded-context packages)
4. Build runtime packages (kernel, outbox, observability, database, action-intent)
5. Wire t3-oss env per package (keys.ts files)
6. Build `@repo/auth` and the initial capability packages (`transport`, `cache`, `notifications`, `payments`)
7. Build `@repo/sync-client` (Zero client, queue, optimistic handlers, reconciliation, zero-cache config)
8. Build `@repo/ui`
9. Build first bounded-context packages and their generators
10. Build NX generators (package, action, event, projection, migration)
11. Build canonical vertical slice in `apps/example/`
12. Wire all three surfaces: client (Expo 55), CLI (Bun), API (Hono on Bun)
13. Add canonical agent docs plus symlinked entrypoints (`AGENTS.md`, `CLAUDE.md`)
14. Configure enforcement (Oxlint, Oxfmt, Nx tags, harness gate, preToolUse hooks)
15. Set up CI with risk-tiered verification and ratchet mode (GitHub Actions)
16. Configure Fly.io deployment (API + zero-cache Machines, fly.toml)
17. Snapshot baseline
18. Begin feature tickets

## GSTACK REVIEW REPORT

| Review        | Trigger               | Why                             | Runs | Status | Findings                  |
| ------------- | --------------------- | ------------------------------- | ---- | ------ | ------------------------- |
| CEO Review    | `/plan-ceo-review`    | Scope & strategy                | 0    | —      | —                         |
| Codex Review  | `/codex review`       | Independent 2nd opinion         | 0    | —      | —                         |
| Eng Review    | `/plan-eng-review`    | Architecture & tests (required) | 2    | CLEAR  | 2 issues, 0 critical gaps |
| Design Review | `/plan-design-review` | UI/UX gaps                      | 0    | —      | —                         |

**VERDICT:** HISTORICAL SNAPSHOT ONLY — this review block predates the current runtime/package-taxonomy decisions and should not be treated as current architectural sign-off.
