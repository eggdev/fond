# Verification enforced

`bun run pr open` refuses a change that has no passing verify receipt on its tree for a flow that the feature map asks for.

## Why

A change that only passes its unit tests can still break the flow that a user runs. The gate makes the agent run the affected flows before review, and the PR's verification record names what ran. See [proof gates code](../../principles/proof-gates-code.md).

## Detection

`clutch doctor` reports this capability as present when git tracks `tools/github/verification-record.ts`, and `clutch.yaml` sets `verification.gate` to `enforce`. It is partial when the tool exists and the gate is `observe`, `off` or unset. See the `verification_enforced` entry in [the registry](./registry.yaml).

## Adopt

1. Take `tools/github/` from Clutch, and set up the verify skill with `setup-verification`.
2. Set `verification.gate: enforce` in `clutch.yaml`.
3. Set `verification_enforced` to `adopted` in `clutch.yaml`.

## Waive

Set `verification_enforced` to `waived` in `clutch.yaml` with a reason and an issue, such as while the verify flows are written.
