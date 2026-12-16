# 0009: Observe prose checks

- **Status:** accepted
- **Date:** 2026-11-30

## Context

Decision [0006](./0006-no-cap-on-the-blocking-checks.md) kept prose checks blocking,
provided each check stops a mistake an agent makes for real.
The owner-authorized shipping-gate review in CL-933 found no friction entry
showing sentence length, rejected terms or temporal phrasing catching a real mistake.

## Decision

Amend 0006: run `check-sentences`, `check-terms` and `check-docs-temporal`
as observed targets. Keep reporting their findings, including CI warning
annotations, without changing validate's exit code.
Other blocking checks and the rule against a fixed cap remain unchanged.

## Consequences

Prose findings remain visible for review without stopping unrelated delivery.
A later proposal to make one blocking must cite real mistakes its reports caught.

**Revisit if:** observed reports demonstrate a recurring mistake that warrants
blocking delivery.
