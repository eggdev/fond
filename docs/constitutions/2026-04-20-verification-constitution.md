# Harness Template — Verification Constitution

**Date:** 2026-04-20
**Status:** Drafted and binding for implementation planning

## Purpose

This document defines the minimum proof required before a change is considered complete in the harness repository.

## Verification Principles

- Verification is required by default, not added only after regressions.
- Risk tier controls verification depth.
- Mutation paths require stronger proof than read-only or presentation changes.
- Autonomous agents must report what they proved and what remains unproven.
- Tests should validate public inputs and outputs over internal implementation details.
- Refactor safety is a first-class goal of the test suite.

## Required Proof by Risk Tier

### `R0`

- docs sanity
- formatting if applicable

### `R1`

- lint
- typecheck for affected scope
- targeted tests for affected code

### `R2`

- lint
- typecheck for affected scope
- targeted unit tests
- affected module tests
- contract tests if a published action/query/projection contract changed

### `R3`

- lint
- typecheck
- integration tests for affected mutation path
- queue/reconciliation tests if client mutation behavior changed
- outbox/idempotency tests if event handling or replay behavior changed
- surface slice tests if API/CLI/client adapters changed

### `R4`

- full lint
- full typecheck
- affected suite or full suite, whichever gives stronger safety
- architecture compliance checks
- explicit proof for backward safety, replay safety, or migration safety as applicable
- strong expectation of human review before merge

## Minimum Proof by Artifact Type

- action: unit + integration
- orchestrator action: orchestration/failure path tests
- reactive handler: idempotency + retry behavior tests
- optimistic client action: queue + local optimistic + reconciliation tests
- projection: consistency tests
- API/CLI/client adapter: at least one surface-level slice test for the changed path

Tests should prefer real collaborators through public seams wherever feasible. Mocking internal repository modules weakens the harness and should be treated as a last resort requiring explicit justification.

## Reporting Standard

Completion reporting should include:

- risk tier
- verification run
- important assertions proved
- checks skipped
- residual risk

## Non-Waivable Principle

A change that alters mutation semantics, sync semantics, kernel behavior, or module-boundary behavior is not complete without explicit verification evidence.
