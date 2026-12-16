# 0016: CI checks run on GitHub Actions, agent review on the host

- **Status:** accepted
- **Date:** 2026-12-09

## Context

Record [0010](./0010-ci-runs-on-local-runners.md) moved every check to local CI
on one machine. With 6 agent lanes and about 110 conversion PRs coming, PRs
waited 2 to 3 hours for 3 local CI slots, and journeys, validate and sast took
95% of the slot time. The repository is public, so GitHub Actions minutes are
free, and `ci.yml` and `sast.yml` read no secret.

## Decision

The owner decided on 2026-12-09, for throughput: GitHub Actions runs `validate`
on each PR, and `validate`, `journeys`, `secrets`, `commits` and `sast` on each
push to `main`. A PR waits for `validate` and the agent review only. Local CI
runs the agent review of each PR head with the host's logged-in CLI, and the
`local-ci test` requests of the Sprig promoter, which reruns and bisects a red
commit of `main`. It runs no check on each `main` push, since Actions covers
them. Release and deploy stay with the promoter and `pr merge`, and scheduled
work stays in T3.

The merge judge, `pr merge` and the promoter trust a check run of the GitHub
Actions app and a commit status of the local CI login. For one check, the
newer of the two counts.

## Consequences

A PR's `validate` no longer queues behind other PRs on one machine, and the
host keeps its cores for agent review and the lanes. Actions logs live on
GitHub, so `pr failures` reads them with `gh run view --log-failed` when no
local CI log exists. A forged commit status of the local CI login still passes
the required check, as under record 0010; pinning the GitHub Actions app on the
required check would close that, once no PR depends on a local status.

A failure that only the host reproduces, such as a cache or a runner image
difference, shows as a red `main` that the promoter reruns on local CI.

**Revisit if:** Actions queue time for a PR's `validate` passes 15 minutes on
most days of a week, or the repository turns private.
