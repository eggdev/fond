# Screens evidence

Each pull request that changes a file a user can see shows its screens at phone and desktop widths, before and after. The web gate checks for paired phone and desktop links for each captured screen and appearance. It checks the evidence revision and head prefix. Reviewers inspect the content and hierarchy.

## Why

"It feels right" is not something a reviewer can check, and a screenshot is. Screens of the head let the owner and reviewers judge the change as a user sees it. See [hold the product bar](../../principles/product-bar.md).

## Detection

`clutch doctor` reports this capability as present when git tracks `tools/github/screens-gate.ts`, and `clutch.yaml` sets `screens.gate` to `observe` or `enforce`. It is partial when the tool exists and the gate is `off` or unset. Set the gate even though `enforce` is the default, so the choice is written down. See the `screens_evidence` entry in [the registry](./registry.yaml).

## Adopt

1. Take `tools/github/` from Clutch, and give each touched screen a journey that calls `shot(name)`.
2. Set `screens.gate: enforce` in `clutch.yaml`, with `screens.paths` when the app source lives elsewhere.
3. Run `bun run pr shots <number>` after a push to a visible change. See [screens](../../../.agents/skills/deliver/references/pull-requests.md#screens).
4. Set `screens_evidence` to `adopted` in `clutch.yaml`.

## Waive

Set `screens_evidence` to `waived` in `clutch.yaml` with a reason. A waiver is reasonable when the repository has no user interface.
