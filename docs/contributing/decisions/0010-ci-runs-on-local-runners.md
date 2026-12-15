# 0010: CI runs on local runners

- **Status:** superseded by [0016](./0016-ci-checks-run-on-github-actions.md)
- **Date:** 2026-12-01

## Context

The owner chose to stop GitHub Actions execution. [Local CI](https://github.com/eggdev/clutch/blob/main/apps/local-ci/README.md)
already runs workflow job definitions through act and posts commit statuses.
PR checks alone leave merges to the default branch unchecked.

## Decision

No CI, release, deploy or scheduled work runs on GitHub Actions. Local-ci runs
PR checks and push checks on the repository's default branch after merges.
Agent review runs as a host-side PR check using the machine's logged-in agent
CLI, without API tokens. Workflow YAML remains the job definition consumed by act.

Release and deploy run in `pr merge`. Scheduled jobs become T3 scheduled tasks.
The ruleset gives the repository-admin role bypass for releases. This changes
the execution home; it does not remove checks or weaken their acceptance rules.

## Consequences

The local runner service, its configuration and credentials must be available
for checks to finish. New repositories join through the documented config and
secrets files. Main checks cancel superseded heads, so polling checks the latest
head when several merges arrive between polls. Logs and artifacts remain on the
runner. Release and deploy failures are reported by `pr merge`; scheduled tasks
need their own T3 configuration.

Record [0003](./0003-a-pure-clutch-sync-takes-owner-findings-as-approved-upstream.md)
describes the former Actions-based sync mechanism as historical context; it
does not authorize Actions execution.

**Revisit if:** local runner outages prevent checks from completing for two
working days in a month, or release recovery requires a different execution host.
