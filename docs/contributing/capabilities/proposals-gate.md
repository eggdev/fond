# Proposals gate

A pull request that changes a file a user can see names its direction in its Intent section. That is the adopted design proposal it builds, the proposal itself, or a `routine: <reason>` line. `bun run pr merge` refuses one that names none.

## Why

A direction is cheap to change in a proposal and costly to change in code. The gate holds the owner's choice of direction before the code, and keeps a build from adopting its own direction. See [hold the product bar](../../principles/product-bar.md).

## Detection

`clutch doctor` reports this capability as present when git tracks `tools/github/proposals-gate.ts`, and `clutch.yaml` sets `proposals.gate` to `observe` or `enforce`. It is partial when the tool exists and the gate is `off` or unset. Set the gate even though `enforce` is the default, so the choice is written down. See the `proposals_gate` entry in [the registry](./registry.yaml).

## Adopt

1. Take `tools/github/` and the design-proposal skill from Clutch.
2. Set `proposals.gate: enforce` in `clutch.yaml`.
3. Write the direction line in each visible PR, as [direction](../../../.agents/skills/deliver/references/pull-requests.md#direction) says.
4. Set `proposals_gate` to `adopted` in `clutch.yaml`.

## Waive

Set `proposals_gate` to `waived` in `clutch.yaml` with a reason. A waiver is reasonable when the repository has no user interface.
