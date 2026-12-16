# Repo-owned agent verification CLI (drives the running app)

A verification CLI is a repository tool that starts the real app and drives it, so an agent can prove a change works.

## Why

Rank 42 of the researched practices. About half of the leading repositories use it (48%). Tests prove units, but an agent also needs proof from the running app. A tool that the repository owns runs each journey and records its evidence the same way each time.

## Detection

[The registry](./registry.yaml) detects a tracked runner and a tracked
verification configuration. Use the runner's `list` action to discover flows
and their coverage from the configuration.

## Adopt

1. Use [setup-verification](../../../.agents/skills/setup-verification/SKILL.md)
   to register executable verification flows.
2. Set `verification_cli` to `adopted` in `clutch.yaml`.

## Waive

Set `verification_cli` to `waived` in `clutch.yaml` with a reason. A waiver is reasonable for a library with no running app, where tests prove each behavior.
