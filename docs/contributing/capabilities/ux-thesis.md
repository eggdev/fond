# UX thesis

A UX thesis is one page that says how the product feels to use. It names the reference product, the job of each screen and the honest states. It also says what users never see, the voice, and when a visible change is done.

## Why

An agent with no written picture of the product builds a generic one. The page gives every agent the same picture before a visible change, so a screen does not drift from the product's intent. See [hold the product bar](../../principles/product-bar.md).

## Detection

`clutch doctor` reports this capability as present when git tracks `docs/design/ux.md` with its six sections in order. They are Reference product, Screens, Honest states, What users never see, Voice and copy, and Done. It is partial when the page exists without them. See the `ux_thesis` entry in [the registry](./registry.yaml).

`check-structure` holds the same sections in `validate`, and fails on a kickoff slot in the page once `KICKOFF.md` is gone.

## Adopt

1. Start from the template UX thesis for a new project. For an existing
   project, [reconcile interaction defaults](../design-adoption.md) with its
   screen jobs and guarantees. Keep product-specific evidence.
2. Run kickoff or fill the slots by hand. Name the reference interaction, default route, each screen’s decision and return path, and the product’s voice. Give evidence for each state. Order states only when one requires another.
3. Link the page from `AGENTS.md` above the process lines.
4. Set `ux_thesis` to `adopted` in `clutch.yaml`.

## Waive

Set `ux_thesis` to `waived` in `clutch.yaml` with a reason. A waiver is reasonable when the repository has no user interface, such as a library or a service.
