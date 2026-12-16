# 0013: Build the design system on effectcn adapters with cross-platform parity

- **Status:** accepted
- **Date:** 2026-12-02

## Context

The starter design system exposed only eight minimal controls while `repo-components/design-system-only` forbade raw HTML elements in features. Agents building real screens either stalled recreating basic controls or risked importing `effect/ui/kit` and `@effect/ui-native/kit` directly inside features, causing web and native views to diverge.

## Decision

Migrate a curated core tier of components from `effectcn` into `packages/design-system`, updated to the pinned official `effect` `4.2.0` (`effect/ui/kit`) release rather than pinned package URLs. Wrap both web (`effectcn` over `effect/ui/kit` with semantic `theme.css` tokens) and native (`@effect/ui-native`) implementations behind one shared `options.ts` adapter interface so features render the same component with identical props across platforms.

Enforce two mechanical rules: only `packages/design-system` may import `effect/ui/kit` or `@effect/ui-native/kit` primitives (recorded in `primitives.yaml`), and a `check-design-system` check rejects web and native export or option drift.

## Consequences

Agents start with a practical component baseline out of the box and cannot reinvent ad-hoc controls inside feature folders; adding a new shared control once in `packages/design-system` automatically serves both hosts consistently. `kickoff-remove-example.ts` preserves the entire design system when stripping the starter example.

Expanding beyond the initial core tier requires supplying both platform adapters (or an explicit documented platform scope) when a new component is added, adding modest upfront work in exchange for cross-platform consistency.

**Revisit if:** upstream Effect UI provides a single cross-platform component kit with shared styling tokens that removes the need for separate web and native adapters.
