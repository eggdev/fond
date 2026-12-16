# 0007: Separate Effect UI hosts over one durable sync model

- **Status:** amended by [0008](./0008-shared-effect-application-and-manual-upgrades.md)
- **Date:** 2026-11-29

## Context

The owner chose an aggressive migration to Effect UI and Effect backend,
prioritizing reliable web and native clients over one shared view tree.
The existing sync pool already owns persisted records, optimistic writes,
server refusals and offline queues.

## Decision

Use separate Effect UI HTML and Fabric views over shared Effect services,
feature Models, Messages and update logic. Keep the durable sync engine and
its wire and storage contracts. Observe it with stream queries; never use
a query cache as durable storage. Replace One, React UI and NativeWind.

## Consequences

Native keeps Expo and React Native, including their required React peer,
without application React components. Web uses Vite and Effect UI. Native
uses Metro with Effect UI's Vite release prebundle. Native modules stay
external to that prebundle.

Effect UI is experimental. Pin one immutable snapshot across its packages
and record the URL dependency exception. Keep the existing npm release-age
rule. Template consumers must migrate their UI before syncing this major
version; a template sync cannot rewrite their product features safely.

The first-screen budget remains 391 modules. Effect is now the renderer,
so the old prohibition on loading any Effect code is replaced by a check
that the removed UI frameworks do not return to the web bundle.

**Revisit if:** a stable Effect UI release changes the host or service APIs,
or platform proof exposes a capability the selected native host lacks.
