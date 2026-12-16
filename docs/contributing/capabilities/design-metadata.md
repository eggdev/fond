# Design metadata

Each reusable component has a `<name>.meta.ts` beside it. The file says when to use the component and when not to, its variants and the limits of its props. A blocking validator, `check-design-system`, holds the metadata and the design lint to the code.

## Why

An agent picks a component from what it reads next to the code. Without metadata it invents a variant or restyles a component, and every screen drifts a little. The validator and the lint make the design system's own limits checkable. See [DESIGN.md](../../../DESIGN.md) and [hold the product bar](../../principles/product-bar.md).

## Detection

`clutch doctor` reports this capability as present when git tracks a `*.meta.ts` file, and the root `checks` target in `package.json` runs `check-design-system`, so it blocks. It is partial when only one holds. See the `design_metadata` entry in [the registry](./registry.yaml).

## Adopt

1. Take `tools/check-design-system.ts`, `tools/design-system/` and the design lint in `tools/lint/` from Clutch.
2. Add a `<name>.meta.ts` beside each reusable component, in the shape of `packages/design-system/ui/component-meta.ts`.
3. Run `bun tools/check-design-system.ts --write-baseline` once, so old findings wait in `.clutch/design-baseline.json`. See [design baseline](../setup/checks.md#design-baseline).
4. Add `check-design-system` to `observedTargets` in `tools/validate.ts`, then move it to the `checks` target in a later PR, as [observed checks](../setup/checks.md#observed-checks) says.
5. Set `design_metadata` to `adopted` in `clutch.yaml`.

## Waive

Set `design_metadata` to `waived` in `clutch.yaml` with a reason. A waiver is reasonable when the repository has no user interface.
