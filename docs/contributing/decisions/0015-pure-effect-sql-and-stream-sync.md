# 0015: Standardize on Effect SQL and Effect UI live streams

- **Status:** accepted
- **Date:** 2026-12-02

## Context

The starter previously layered Drizzle ORM (`1.0.0-rc.5`) over `@effect/sql-sqlite-bun` and maintained a custom local-first client storage stack with hand-rolled IndexedDB, `localStorage` rescue copies, and `@op-engineering/op-sqlite`. Effect `4.2.0` ships native SQL tooling (`SqlClient`, `SqliteMigrator`, `afterCommit`), `KeyValueStore` for warm cache persistence, and `effect/eventlog` for products that need durable offline write logs.

## Decision

Drop Drizzle ORM and Drizzle Kit from the starter and standardize server data access and migrations on native `effect/sql` (`@effect/sql-sqlite-bun`, `SqlClient`, and `SqliteMigrator`) with BetterAuth using its native `bun:sqlite` adapter directly.

Replace the custom client IndexedDB, rescue-copy, and `op-sqlite` storage layers with a slim in-memory reactive sync store fed by `effect/rpc` streams and backed by Effect's `KeyValueStore` warm cache (`KeyValueStore.layerStorage` on web and `KeyValueStore.layerMemory` on native). Move durable offline write queuing across restarts to an opt-in `effect/eventlog` addon for products that need it.

## Consequences

The starter eliminates a pre-release ORM dependency, drops `idb` and `@op-engineering/op-sqlite`, and removes thousands of lines of custom sync plumbing while keeping real-time multi-device sync, optimistic UI updates, authoritative server commands, `/mcp` tool exposure, and `contract.json` compatibility checks.

Package migrations live as ordered SQL files in `repo/migrations/` checked by `check-db` (dry-run apply and idempotency against in-memory SQLite) and protected against edits by `check-migrations`. Products that need offline-first write queuing adopt the `effect/eventlog` addon instead of carrying that complexity in every new project.

**Revisit if:** projects routinely hit schema-migration authoring friction without declarative DDL diffing, or a majority of new starter products require offline write queuing on day one.
