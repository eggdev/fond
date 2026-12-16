# 0011: Verify factory and application workflows with LemmaScript

- **Status:** accepted
- **Date:** 2026-12-02

## Context

Commit `77689fff` ([CL-933](https://github.com/eggdev/clutch/blob/main/.clutch/issues/CL-933.md)) removed LemmaScript because it imposed a Dafny toolchain to prove trivial CRUD getters while fighting opaque Effect Schema types. At the same time, multi-step agentic delivery pipelines (`plan`, `implement`, `review`) and durable product state machines need formal guarantees that unit tests alone miss: gate completeness on the current revision, bounded rework loops, legal transition graphs and absorbing cancellation.

## Decision

Reintroduce LemmaScript (`lsc` with Dafny) strictly for pure `*.machine.ts` workflow transition kernels, never for trivial CRUD helpers or code that imports Effect or Effect Schema. Maintain two separate workflow systems over that shared formal tool:

1. **Software Factory workflows (`factory/workflows/`):** govern agentic delivery pipelines where agents retain light ambiguity inside a step and return a ternary outcome (`pass`, `fail` or `cancel`). Eligible steps run in parallel by default, with a configuration toggle to run eligible steps sequentially in alphabetical order by step ID.
2. **Application workflows (`packages/<pkg>/workflows/`):** govern product business state machines persisted through the database, transactional outbox and synced UI records.

Each workflow keeps one canonical source of truth in its `*.machine.ts` file; no duplicate YAML or JSON state list is maintained alongside it. Effect runners bind step handlers exhaustively by type, and Nx generators (`workflow`, `workflow-step` and `app-workflow`) update that single definition and regenerate its proof artifacts.

## Consequences

Formal proof cost stays proportional to real risk: CI runs Dafny only on manifest-listed `*.machine.ts` files, while `proveClaims`, integration tests and platform journeys continue to verify Effect services and runtime behavior. Adding or changing a step requires updating the machine's postconditions and regenerating its `.dfy` proof, preventing stale passes or unbounded retry loops from shipping.

Two distinct runtimes exist because agent orchestration and tenant-scoped product workflows have different lifecycles, storage and failure modes, even though both share the pure state-machine pattern and LemmaScript tooling.

**Revisit if:** Dafny verification exceeds 60 seconds in CI on the workflow manifest, or Effect ships native formal verification that proves the same transition invariants without an external prover.
