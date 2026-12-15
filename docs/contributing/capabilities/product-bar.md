# Product bar principle

The product bar is a principle: a feature is not done when it only works. Each state is designed, the copy is plain, and a person would trust it on first use.

## Why

Without a written bar, an agent stops at a demo: the happy path works, and loading, empty and error states are missing. The principle sets the bar that the UX thesis, the review rubric and the screens gate hold. See [hold the product bar](../../principles/product-bar.md).

## Detection

`clutch doctor` reports this capability as present when git tracks `docs/principles/product-bar.md`, and the principles index links `./product-bar.md`. It is partial when only one holds. See the `product_bar` entry in [the registry](./registry.yaml).

`check-structure` holds the same two facts in `validate`.

## Adopt

1. Copy `docs/principles/product-bar.md` from the template. Clutch manages `docs/principles/`, so a project that takes the folder gets it.
2. Add its row to `docs/principles/index.md`, with the checks that hold it.
3. Link it from `AGENTS.md`.
4. Set `product_bar` to `adopted` in `clutch.yaml`.

## Waive

Set `product_bar` to `waived` in `clutch.yaml` with a reason. A waiver is reasonable when the repository has no user interface.
