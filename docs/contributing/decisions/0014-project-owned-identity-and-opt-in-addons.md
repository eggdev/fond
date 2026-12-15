# 0014: Keep downstream projects independent with project-owned identity and opt-in addons

- **Status:** accepted
- **Date:** 2026-12-02

## Context

Even after [0008](./0008-shared-effect-application-and-manual-upgrades.md) retired automatic template sync, template leakage remained in branch conventions (`clutch/cl-` hardcoded in auto-merge rules), ticket identifiers and workflow assumptions. Downstream projects also need optional SaaS capabilities (Clerk, WorkOS, Postgres, Stripe, notifications, blob storage) without carrying unused vendor code in every fresh starter.

## Decision

Keep the `clutch` CLI as credited tooling for running issues, validation and factory workflows, but ensure generated projects own their own ticket prefixes, branch names and independent histories with zero forced upstream sync and no hardcoded `clutch/cl-` assumptions.

Place optional SaaS integrations in a future opt-in `addons/` catalog behind Effect `Context.Service` and `Layer` boundaries rather than shipping them in the base template. Teams select needed addons during kickoff or add them later through generators, while unselected addons are excluded from the project.

## Consequences

Spun-up repositories read and behave purely as the owner's product repository while keeping the same validated CLI and workflow rails. Auto-merge, worktree naming and PR tooling derive prefixes from project configuration rather than Clutch's own ticket prefix.

The template repository bears the maintenance cost of keeping opt-in addons tested in isolation once introduced, and downstream teams remain responsible for applying any upstream template improvements manually.

**Revisit if:** maintaining isolated addons creates higher upgrade drift than a small set of versioned standalone packages published to npm.
