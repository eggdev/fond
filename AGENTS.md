# <!-- kickoff: product name --> agent instructions

<!-- kickoff: One sentence: what the product is and who it is for. -->

- While [KICKOFF.md](./KICKOFF.md) exists, work on the template is fine. In a new project, ask before doing product work outside kickoff.
- Before a visible change, identify the person, their task and what they could lose. Read [project intent](./docs/contributing/project-intent.md) and the [UX thesis](./docs/design/ux.md).
- For UI, follow [DESIGN.md](./DESIGN.md). Start with the content, next decision and return path. Compose from the project’s shared controls.
- Meet the [product bar](./docs/principles/product-bar.md). Prove the result in a journey and inspect the same state on phone and desktop.
- Never ship web-only feature PRs. Every feature and shared UI module ships on both web and native in the same PR; `check-platform-parity` hard-blocks web-only feature changes across both surfaces.
- To build a feature, start from the [Add a feature](./docs/contributing/index.md#add-a-feature) recipe.
- Follow the Effect and Effect UI coding traits in [.agents/traits/](./.agents/traits/) (manifest in [.clutch/effect-traits.yaml](./.clutch/effect-traits.yaml)).
- `validate`, the merge gate and the [deliver skill](./.agents/skills/deliver/SKILL.md) lock the process. Follow what they print. Open a process doc only when one sends you there.
- "Log this" means [capture the owner's words](./.clutch/README.md#capture) without starting work.
- Record friction that costs more than five minutes with `mise exec -- bun run clutch friction add`.
- Before handing back local changes, run `mise exec -- bun run validate`.
