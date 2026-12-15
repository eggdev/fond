# 0008: One Effect application with deliberate platform adapters and manual upgrades

- **Status:** accepted
- **Date:** 2026-11-30

## Context

The owner wants a starter whose business decisions have one implementation,
whose views fit each platform, and whose machinery uses upstream Effect and
Effect UI wherever they meet the requirements. Replacing frameworks alone left
duplicated startup, incomplete resource ownership and an automatic project sync
workflow the owner no longer wants.

## Decision

Amend 0007: keep separate HTML and Fabric hosts, with one shared application
composition and shared feature logic. Models, Messages, updates, Commands,
Queries, route definitions and durable policies have shared owners. A platform
supplies real storage, entropy, configuration, host routing and rendering.
Platform-only presentation state stays local through an explicit interface.

Construct the application with Effect Layers and Scope. Acquire and release
storage, workers, subscriptions and transport in dependency order. Release must
preserve persisted pending writes. Foreign Promise APIs are adapters, not a
second application lifecycle.

Use the pinned upstream framework's component, routing, device, build and test
facilities where they satisfy the requirement. Retain custom synchronization
semantics only with explicit tests for capabilities upstream does not establish.
A query cache is not proof of durable queued-write recovery.

Generated projects own their source after creation or initial adoption. Remove
project synchronization, managed-file lineage, automatic update PRs and their
special merge approval path. Teams choose and implement upgrades manually in
ordinary reviewed changes. Doctor checks use a revision chosen by the team.

## Consequences

Generators emit shared logic and separate views. Structural checks enforce
ownership rather than guessing business semantics from event names. Tests run
shared behavior through both hosts and verify clean project installation.

Native runtime proof includes an embedded release bundle without Metro, queued
writes across outage/relaunch and recovery. A successful web run or Debug binary
installation cannot substitute for those assertions.

The code-reduction target remains a measurement, not permission to remove
required behavior or disguise moved code as deleted code. Project sync is an
explicitly retired capability under this decision.

**Revisit if:** upstream frameworks supply equivalent durable synchronization,
or real platform requirements expose a missing adapter or shared abstraction.
