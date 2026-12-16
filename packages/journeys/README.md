# Journeys

A journey in `features/<feature>/journeys/<id>.journey.ts` calls
`journey(title, steps)` from `@repo/journeys/testing/journey`. Its builders
come from `@repo/journeys/testing/steps`. The web runner registers a measured
Playwright test; the native runner compiles the same declaration to a
Maestro execution artifact.

The phone lane uses WebKit with iPhone settings. Tablet and desktop use
Chromium. Every journey runs once per device with no retry. Layout shifts,
click budgets and accessibility violations fail the run. Screen findings
are retained in the measures. See
[budgets](https://github.com/eggdev/clutch/blob/main/docs/contributing/end-to-end-testing.md#budgets).

`shot(name)` captures light and dark screenshots. Local runs write to
`test-results/visual/`; CI compares committed baselines and uploads new or
changed shots. For the first baseline, push the PR, run
`mise exec -- bun run visual pull <pr>`, inspect and commit the CI shots,
then push again. See
[screenshots](https://github.com/eggdev/clutch/blob/main/docs/contributing/setup/verification.md#screenshots).

`tool(command, input)`, `holds(record, field, values)` and
`serverHolds(load, id, field, values)` take contract declarations, so a rename
or wrong field fails the type check. `Contract:` in the header lists record,
command or load names from `contract.json`; a doc path does not count.
Steps with no native form need `webOnly(step, reason)`. See
[data journeys](https://github.com/eggdev/clutch/blob/main/docs/contributing/end-to-end-testing.md#data-journeys).

A `Core:` journey uses literal user actions and named `outcome` steps. It
starts at `/`, creates its account through screens, and receives no
development organization cookie. The runner checks that every required
outcome held on each web device. See the
[core catalog](https://github.com/eggdev/clutch/blob/main/docs/contributing/journeys/core.md).

`types/` holds the shared step types, catalog and click budget rule.
`testing/` holds the builders and Playwright helpers. The runner and browser
configuration live in `tools/journeys/`.
