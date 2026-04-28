# Fond — Enforcement Constitution

**Date:** 2026-04-20
**Status:** Drafted and binding for implementation planning

## Purpose

This document defines how the Fond repository mechanically prevents architectural drift and malpractice.

## Enforcement Layers

From weakest to strongest:

1. canonical docs and ADRs
2. generators and file-shape conventions
3. local agent hooks
4. lint and typecheck
5. Nx tags + lint rules + enforcement gate checks
6. enforcement gate
7. CI ratchet
8. nightly deep verification

## Risk Policy

Risk policy determines verification depth. It does not relax legality.

### Risk Tiers

- `R0` — docs, comments, non-executable metadata
- `R1` — localized presentation or isolated read-only changes
- `R2` — business-module logic, contracts, queries, or projections
- `R3` — mutation flows, queue/reconciliation, outbox handlers, auth/policy, API/CLI mutation adapters
- `R4` — kernel/runtime, transaction semantics, idempotency, sync architecture, module boundaries, verification system

The highest matching tier wins.

## Enforcement Gate

The enforcement gate fails changes that are architecturally illegal, regardless of risk tier.

### Hard Fail Conditions

- business logic introduced into `apps/*`
- cross-module internal imports
- relative imports anywhere in repository code or tests
- broad package-root imports that bypass the direct file import model
- direct infrastructure access from business logic outside approved services/runtime seams
- business mutation outside kernel-executed actions
- required workflow hidden in async event processing
- event handlers mutating without invoking actions
- UI components owning optimistic business logic
- UI-facing code reading authoritative write models directly
- queued client actions without idempotency or operation metadata
- tests mocking internal `@repo/*` modules or local relative implementation files instead of validating public behavior
- new repo shapes that bypass generator conventions without explicit approval

## Module-Boundary Strategy

NX tags should encode package kind and public/internal boundary metadata at minimum:

- runtime
- client-runtime
- capability
- domain
- ui
- testing
- app
- config
- public seams
- internal implementation

The matrix is strict by default: forbidden unless explicitly allowed.

The repository may enforce this matrix through repo-owned lint and enforcement-gate checks rather than relying on a single linter plugin. The enforcement mechanism can change; the matrix itself may not.

Repository code uses direct TypeScript path aliases instead of package manifest export maps. Packages import other packages through `@repo/<package>/<file>`, apps import their own internals through `@/*`, and package-root imports remain illegal.

### Source Matrix

- `runtime -> runtime` allowed through public seams only
- `runtime -> auth` allowed where required by kernel execution
- `runtime -> client-runtime|domain|ui|app` forbidden
- `client-runtime -> runtime|capability` allowed through public seams only
- `client-runtime -> domain` allowed through explicit public action/projection/query seams only
- `client-runtime -> ui|app` forbidden
- `capability -> runtime|capability` allowed through public seams only
- `capability -> domain|client-runtime|ui|app` forbidden
- `domain -> runtime|capability|domain` allowed through public seams only
- `domain -> client-runtime|ui|app` forbidden
- `ui -> runtime|client-runtime|capability|domain|ui` allowed through public seams only
- `ui -> app` forbidden
- `app -> runtime` allowed only through narrow public seams
- `app -> client-runtime|capability|domain|ui` allowed through public seams only
- `app -> ui` is the preferred rendering/composition path
- `config` is tooling-only and not a normal business dependency path

### Test Matrix

- `@repo/testing` is allowed only in test code
- tests may use public seams and approved harnesses
- tests may not bypass internals across package boundaries

## Generator Enforcement

Generators should create:

- module skeletons
- action files
- event files
- projection files
- tests

Generated structure is the default allowed path. Hand-authored alternatives should be exceptional.

## Required Change Metadata

Every non-`R0` change should surface:

- risk tier
- affected modules
- mutation paths touched
- checks run
- checks skipped
- constitutions implicated

## Ratchet Principle

Once a verification or enforcement rule is added, the template should ratchet toward stricter compliance rather than periodically loosening standards.
