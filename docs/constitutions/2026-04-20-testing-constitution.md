# Harness Template — Testing Constitution

**Date:** 2026-04-20
**Status:** Drafted and binding for implementation planning

## Purpose

This document defines the concrete test expectations for the harness template. It is intentionally separate from the broader verification constitution so testing standards remain explicit and reviewable.

## Testing Philosophy

- Tests should prove architecture-critical behavior, not just improve coverage numbers.
- Action boundaries, offline mutation flows, reconciliation, and idempotency are first-class test targets.
- Shared runtime changes require stronger tests than leaf presentation changes.
- Tests should align to the architectural seams agents are expected to use.
- Tests should validate public inputs and outputs so they remain useful during refactors.
- Internal implementation mocking should be minimized aggressively; tests are expected to behave as validation tools, not approval snapshots of wiring details.

## Mandatory Test Categories

### Action Tests

Every published action should have:

- happy-path test
- validation failure test
- authorization/policy test where applicable
- domain invariant failure test where applicable
- idempotency behavior test where applicable

### Orchestration Tests

Every orchestrator action should have:

- success path across called actions
- failure propagation test
- no-bypass test for cross-module behavior where practical

### Reactive Handler Tests

Every mutating event handler should have:

- duplicate-delivery/idempotency test
- retry-safe behavior test
- action-invocation test proving it does not mutate directly

### Queue and Optimistic Client Tests

Every client-facing mutation should have:

- enqueue test
- optimistic local state transition test
- server confirm reconciliation test
- failure/conflict reconciliation test
- replay-after-reconnect test for offline-capable flows

### Projection Tests

Projection logic should have:

- correct projection shape assertions
- same-transaction or async update behavior tests, depending on category
- rebuild/replay test for projections that must be recoverable

### Surface Slice Tests

For canonical business paths, the template should prove:

- API adapter -> action -> projection path
- CLI adapter -> action path
- client action intent -> optimistic state -> reconciliation path

## Deep Verification

Nightly or scheduled checks should include:

- mutation testing on core action paths
- drift checks for architectural shape
- replay tests for outbox/projection rebuild scenarios as they become available

## Test Placement

- module-local tests live with the owning module
- shared runtime tests live with shared runtime packages
- surface slice tests live near the adapter surface or in a dedicated integration suite

## Import and Mocking Rules

- Tests should use the same TypeScript path alias or package/subpath imports that production code uses.
- Relative imports are forbidden in tests.
- Tests may not mock internal `@repo/*` modules or internal relative files simply to isolate implementation details.
- If mocking is required for an external system boundary, prefer mocking the external boundary or approved service seam, not internal module code.
- Public contracts, action intents, projections, and observable outputs are the preferred assertion surface.

## Testing Anti-Patterns

- asserting implementation trivia instead of business/runtime behavior
- UI-only tests for mutation semantics that belong in queue/action tests
- relying on E2E tests to cover missing action or reconciliation tests
- shipping new mutation paths with only happy-path tests
- mocking internal repository modules so thoroughly that refactors can break real behavior without failing tests
