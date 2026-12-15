# <!-- kickoff: product name --> agent instructions

<!-- kickoff: One sentence: what the product is and who it is for. -->

- While [KICKOFF.md](./KICKOFF.md) exists, work on the template is fine. In a new project, ask before doing product work outside kickoff.
- Before a visible change, identify the person, their task and what they could lose. Read [project intent](./docs/contributing/project-intent.md) and the [UX thesis](./docs/design/ux.md).
- For UI, follow [DESIGN.md](./DESIGN.md) and compose from `packages/design-system`. Apply the [interaction defaults](./docs/design/interaction-defaults.md) to the shipped task and its journey.
- Meet the [product bar](./docs/principles/product-bar.md). Exercise the changed behavior and inspect each affected state at phone and desktop widths.
- To build a feature, start from the [Add a feature](./docs/contributing/index.md#add-a-feature) recipe.
- Follow the Effect and Effect UI coding traits in [.agents/traits/](./.agents/traits/) (manifest in [.clutch/effect-traits.yaml](./.clutch/effect-traits.yaml)).
- `validate`, the merge gate and the [deliver skill](./.agents/skills/deliver/SKILL.md) lock the process. Follow what they print. Open a process doc only when one sends you there.
- "Log this" means [capture the owner's words](./.clutch/README.md#capture) without starting work.
- Record friction that costs more than five minutes with `mise exec -- bun run clutch friction add`.
- Before handing back local changes, run `mise exec -- bun run validate`.
