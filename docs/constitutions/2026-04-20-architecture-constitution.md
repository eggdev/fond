# Harness Template — Architecture Constitution

**Date:** 2026-04-20
**Status:** Drafted and binding for implementation planning

## Purpose

This document defines the architectural law of the harness template. It is the canonical source for repository shape, runtime model, mutation rules, and coordination rules.

## Non-Negotiable Principles

- Business logic is Effect-native.
- Pragmatic DDD with bounded business packages is the organizing model.
- `apps/*` are delivery adapters, not logic owners.
- Cross-package collaboration happens only through intentionally public seams.
- No business mutation path exists outside a kernel-executed action boundary.
- UI reads projections only and writes via typed action intents only.
- Client optimism is required; server truth remains authoritative.

## Runtime Model

- `Effect` is the mandatory business runtime.
- Business actions are Effect programs executed through a thin shared kernel.
- Typed failures are preferred over thrown domain exceptions.
- Dependencies are provided through Effect services/layers rather than direct business-level imports.
- Time, randomness, config, transactions, and observability should be explicit runtime seams.

## Repository Shape

The primary unit of ownership is the bounded-context package.

```text
packages/
  runtime/            # universal action kernel
  outbox/             # durable event/outbox machinery
  observability/      # OTEL and structured logging
  database/           # db client, schema, tx helpers
  action-intent/      # shared mutation intent contracts
  sync-client/        # Zero-backed client runtime
  auth/               # identity, actor, session, consent, claims
  payments/           # capability package
  cache/              # capability package
  notifications/      # capability package
  transport/          # request/invocation/webhook adapters
  ui/                 # rendering primitives and composition
  testing/            # shared test harnesses only
  typescript-config/  # tooling only
  <bounded-context>/  # first-class domain package
    domain/
    contracts/
    actions/
    policies/
    stores/
    events/
    projections/
    queries/
    tests/
apps/
  api/
  cli/
  client/
```

## Package Kinds

Every package must declare a kind from day one:

- `runtime`
- `client-runtime`
- `capability`
- `domain`
- `ui`
- `testing`
- `app`
- `config` for tooling-only packages

## Ownership Rules

- A bounded-context package owns its domain, contracts, actions, policies, stores, events, projections, and queries.
- Capability packages expose standardized seams; they do not own domain-specific orchestration.
- Apps may compose public seams, but may not implement business rules.
- Packages may not import another package's internals.
- Public APIs should be narrow, direct, and intentional.
- Repository code must use TypeScript path aliases and direct file imports rather than relative imports.
- Imports should target the specific file or subpath needed rather than broad package roots.

The repository should remain relatively flat. Deep nesting should be introduced only for real architectural boundaries.

## Action Model

There are three action categories:

- `atomic` — one module owns one business invariant boundary
- `orchestrator` — initiating module coordinates published actions in sequence
- `reactive` — invoked from event handling after a committed domain event

Rules:

- Required workflow steps use action-to-action coordination.
- Optional reactions and downstream work use domain events.
- Event handlers that mutate state must invoke actions rather than mutate directly.
- Orchestration lives in the initiating module unless the process is long-running and stateful.

Every action also declares:

- `visibility: "public" | "internal"`
- `transactional: boolean`
- `capabilities: []` from the approved capability registry

## Kernel Responsibilities

The thin shared kernel is mandatory for all action execution. It owns:

- action definition and execution helpers
- `ActionContext` provisioning through the Effect environment
- auth/actor resolution handoff
- idempotency enforcement
- transaction orchestration
- OTEL span creation and structured logs
- domain event collection and durable outbox writes
- standard action metadata and lifecycle hooks

The kernel must not become a second home for business logic.

## ActionContext

Every action runs through one kernel path and receives context from the Effect environment.

Always present:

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

`request` contains execution lineage and origin metadata:

- `id`
- `correlationId`
- `causationId`
- `surface`
- `source`
- `receivedAt`

User/session/network security details belong under `auth`, not under `request`.

## Transaction and Event Rules

- Actions declare whether they are transactional.
- The kernel applies declared transaction scope.
- Authoritative state changes and outbox records must commit atomically.
- Required business correctness may not depend on asynchronous event handling.
- Async handlers must tolerate retries, duplicate delivery, and delay.

## Read/Write Model

- Authoritative write models live on the server.
- UI-facing code reads projections/read models only.
- Clients write by sending typed `ActionIntent`s.
- Client optimism may patch projected state locally, but the projection is never the source of truth for mutation semantics.

## Projection Strategy

Projection updates use a hybrid model:

- core interactive projections may update in the same transaction as the action
- secondary and derived projections should update asynchronously from the outbox

This is a product-latency rule, not a free-for-all. Teams must categorize projections explicitly.

## Offline-First Model

- Offline-first and optimistic behavior are first-class template requirements.
- Client mutations are queued typed action intents.
- The client may `enqueue` intents locally and replay later.
- API and CLI generally `invoke` intents immediately.
- Reconciliation states must be explicit: `pending`, `sent`, `confirmed`, `failed`, `conflicted`.

## Observability Rules

- Every action execution produces a span and structured logs.
- Action metadata includes actor identity, action name, idempotency key, correlation, and causation identifiers.
- Outbox work inherits trace context where possible.
- Replays, retries, and idempotent hits must be visible in telemetry.

## Prohibited Patterns

- Business logic in `apps/*`
- Cross-package internal imports
- Relative imports in repository code or tests
- Barrel exports or broad package-root imports as an escape hatch
- Direct UI reads from authoritative write models
- UI component-owned optimistic business logic
- Direct business mutation outside kernel-executed actions
- Required workflow hidden in async event handling
- Ad hoc per-surface mutation contracts
