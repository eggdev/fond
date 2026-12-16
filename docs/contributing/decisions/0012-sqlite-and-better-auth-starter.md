# 0012: Default new projects to SQLite and BetterAuth

- **Status:** accepted
- **Date:** 2026-12-02

## Context

The starter previously ran PGlite locally and required Postgres plus a custom production `ActorsLive` Layer before an application could deploy. Most new projects do not need a managed Postgres cluster on day one, and shipping a fail-closed auth stub blocks getting a working product live quickly.

## Decision

Drop PGlite completely from the starter and standardize the default backend database on SQLite for local development, tests and single-node production deployments. Bake BetterAuth into `packages/identity` over the same SQLite database as the default `ActorsLive` Layer so new projects start with real sign-up, sign-in and sessions out of the box.

Keep all Drizzle table definitions and SQL queries strictly inside private `repo/` sections so a project that outgrows single-node SQLite can swap its `repo/`, database driver and wake layers to Postgres without changing contracts, commands, services or Effect UI views.

## Consequences

Every spun-up project runs one database engine with zero external infrastructure and real authentication from its first deploy. `packages/sync` simplifies its default wake and job-claiming paths for single-node SQLite.

Multi-process horizontal scaling and Postgres-specific features (`LISTEN/NOTIFY`, `FOR UPDATE SKIP LOCKED`) leave the default starter and become an explicit upgrade path (or opt-in addon) when a project's scale justifies it.

**Revisit if:** single-node SQLite lock contention blocks real starter workloads before a project reaches multi-instance scale, or BetterAuth drops first-class Drizzle SQLite support.
