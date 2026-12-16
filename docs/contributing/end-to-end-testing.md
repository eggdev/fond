# End-to-end testing

End-to-end tests drive the real app through its user-facing entry point:
browser, native app or CLI. A journey is one end-to-end test. See
[journeys](./setup/verification.md#journeys) for the files, the runner and the
check. The locator guidance below applies to browser journeys. Native journeys
compile the same `.journey.ts` steps to a generated Maestro flow.

## What to test

- Each [hard invariant](./project-intent.md#hard-invariants) has one journey.
  Project intent lists them.
- Add a journey only when the flow is user-critical and a faster test cannot
  cover it.
- Prefer one broad journey over many narrow regression tests. Do not add a
  journey to lock in a bug fix that is unlikely to come back.
- Do not test styling, implementation details or utility functions here.

## Structure

- One `.journey.ts` file calling `journey(title, steps)`. Keep its steps inline.
- Write each test like a manual tester's script: one setup, then each action
  and assertion of the journey.
- Do not split one journey into small tests to isolate each assertion.

## Locators

- `getByRole` for buttons, links, headings and inputs.
- `getByLabel` for form fields.
- `getByText` only for short, stable copy.
- A CSS locator only when no accessible locator exists.

## Assertions

- Assert what the user sees: a message, a redirect, a visible element.
- Wait for the UI result. Never wait for a fixed time.
- Assert the important states between steps inside the same journey. Do not
  write separate tests for a loading state or a transition.
- Use real input values. Keep credentials and email addresses fake and local.

## Server health and no retry

- Before each test, probe the server health route. When the server is dead,
  fail at once with a named error.
- A journey runs once on each device, with no retry. A failed run fails the
  check, so one commit gets one verdict.
- A crash, a timeout, an assertion, a layout shift, a click budget and an axe
  failure each fail the check.
- Fix a flaky journey. Do not make it wait longer, and do not add retries.
  The [flake hunt](#flake-hunt) counts how often each journey fails.

## Flake hunt

A journey that fails at random can pass one PR and fail the next. The
manual journey measurement command (outside the scheduled hunt)
shows it. It runs `bun tools/journeys/run.ts --hunt 20`: each web journey runs
20 times on each device, with no retry.

- The step summary has a table with one row for each journey and one column for
  each device. A cell such as `2 of 20` counts the first runs that failed.
  `no run` means the journey did not run on that device.
- A journey that failed a run gets a warning in the run. A journey that did not
  run on a device gets another one.
- The job passes when a journey fails, because it only measures. It fails when
  it measured nothing for a journey. That is the case when Playwright wrote no
  report, when a journey file did not load, and when a journey ran on no device.
- It quarantines no journey, files no friction entry, writes no measures file
  and opens no PR. It never blocks a PR.
- The job has a limit of 45 minutes, and Playwright writes the report at the
  end. A hunt that passes the limit leaves no table. Lower the count or raise
  the limit when the journeys grow.
- The report and the trace of each failed run are in the `journey-hunt-traces`
  artifact for 14 days.
- When the hunt names a journey, file one issue for it with the cause. File an
  issue that gives more journeys the clock only when the cause is timing.
- The `journeys` check on `main` has no retry of its own either. A failed run
  turns the commit red, and the Sprig promoter reruns it once before it
  bisects and reverts. See [Sprig](./operations/sprig.md).
- Run it locally with a smaller count: `mise exec -- bun run journey --hunt 3`.

The same workflow has a `claims` job. It proves the contract claims of each
package with a new seed each night. Unlike the `journeys` job, it fails when
a claim breaks. See [Claims](./architecture/contract.md#claims).

## Devices

Each web journey runs on three devices, on each push to `main`. A PR runs the
journeys of its touched features at `pr open`, for its screens. They are the
three widths of [mobile first](../principles/mobile-first.md#three-widths).

| Device  | Viewport   | Emulation                                     | Screenshot name |
| ------- | ---------- | --------------------------------------------- | --------------- |
| Phone   | 390 × 844  | WebKit, iPhone touch and a 3x screen          | `mobile`        |
| Tablet  | 820 × 1180 | Touch, a 2x screen, a Chrome on Android agent | `tablet`        |
| Desktop | 1440 × 900 | Desktop Chrome                                | `desktop`       |

`webDevices` in `tools/journeys/journeys.ts` names them. The Playwright config
makes one project per device. It runs 1 to 3 workers in parallel, scaled by CPU
cores and RAM (override with `JOURNEY_WORKERS`). Install both engines locally
with `mise exec -- bunx playwright install chromium webkit`. WebKit covers
Safari's engine; it does not replace testing on a real iPhone.

The shared journey runner uses `@repo/journeys/testing/test` internally to
measure each run. See [data journeys](#data-journeys) for the step builders.

## Budgets

The journey test holds each run to the budgets in `budgets:` of `clutch.yaml`.
The [core journey catalog](./journeys/core.md#budgets) names them.

- **Layout shift.** The test counts each layout shift that comes with no user
  input in the last 500 ms. It takes the largest session window, as Chrome
  does. A run at or over `budgets.layoutShift` fails, and names the elements
  that moved. The default is 0.01.
  The check compares the value before it rounds it. It rounds only the value
  in the message.
- **Clicks.** The test counts each activation. That is each click or tap,
  and each key that clicks a control, such as Space or Enter on a button. A
  choice in a `<select>` also counts. Enter that sends a form with no submit button also
  counts. A press and hold or a drag that activates nothing does not count.
  Typing counts as keys only. At the outcome where the budget of a core
  journey ends, a run over its budget in `budgets.clicks` fails. The default
  for sign-up is 3.
- **Accessibility.** `accessible(page, 'where')` runs axe, and fails on any
  violation, `minor` included. `outcome()` runs axe after each outcome holds,
  and the test runs it once more on the last page.

A failure of one of these budgets fails the run. The measures file names the
kind of each failure.

The runner does not check `timeToValue` yet. Each outcome records its time
from the start of the test, so a later tool can check it.

A larger budget is the owner's decision. See
[proof gates code](../principles/proof-gates-code.md#the-owner-decides).

## Measures

Each journey writes one JSON file, which the council review reads:

- `test-results/journeys/measures/<id>.json` for a web journey
- `test-results/journeys/measures/<id>.<ios|android>.json` for a native journey

The file has a run for each device. Each run has its result, `passed` or
`failed`, and its try. A web try has these measures:

| Field                   | What it holds                                                               |
| ----------------------- | --------------------------------------------------------------------------- |
| `layoutShift`           | The largest window, its page and the elements it moved                      |
| `shifts`                | Each layout shift with no recent input                                      |
| `clicks`, `keys`        | Each activation, and each key press                                         |
| `steps`                 | What a click budget counts                                                  |
| `clickBudget`           | The budget, the steps it counted, and where it starts                       |
| `outcomes`              | Each outcome, its `elapsedMs`, and the clicks and keys                      |
| `axe`                   | Each axe run, with each violation and its impact                            |
| `failure`               | The kind and the message of what failed the try                             |
| `screen`                | The layout problems of the last page, as shown and at the largest text size |
| `durationMs`, `budgets` | The time of the try, and the budgets that it used                           |

The `failure` kind is `layout-shift`, `click-budget` or `axe` for a measured
budget. It is `timeout`, `assertion` or `crash` for any other failure. A device
run that failed a measured budget also has `budgetFailure`, with its kind and
its message.

The measures read the top document only. A click or a layout shift inside an
iframe, such as a payment or captcha frame, is not counted. A native try has only its result and its time. CI keeps the web files as the
`journey-measures-web` artifact.

## Agent and pool

A journey reads what the app stores and calls what the app serves. It adds no hook to the app.
Four helpers in `@repo/journeys/testing` do that:

- `poolState(page)` reads the cached sync snapshot that the page stores under `clutch:sync:cache` in `localStorage`. It returns `undefined` when the cache is missing, and it never creates one.
- `records(page, 'Note')` returns the records of one model in that pool.
- `settled(page)` waits until each command that the page ran has its answer from the server.
- `callTool(page, 'notes_create', input)` calls an agent tool as the organization of the page. It posts a JSON-RPC `tools/call` to `/mcp`, and it throws with the code and the reason when the tool refuses.

`poolState` reads the client's `clutch:sync:cache` snapshot directly from
`localStorage`. See [the pool helper](../../packages/journeys/testing/pool.ts).

The template's [notes journey](https://github.com/eggdev/clutch/blob/main/features/notes/journeys/notes-sync.journey.ts) uses all four.

## Screen findings

The journey test checks the last page of each passed try for layout problems that a person sees.
`screenProblems` reports each one as a sentence. A page that scrolls sideways is one. A box that clips its text is another, and so is a visible text past the right edge of the window.
`atLargestText` runs the same check with the root font size at 200%, which is what a person with the largest text setting sees.

The test records both lists in the measures, under `screen`. A finding never fails a try.
`bun run verify` prints each finding. See [verify report](./setup/verification.md#verify-report).

## Motion

`motion(name, target, axis)` makes the feel of a press feedback a number. It presses and holds the target, and samples its box on every animation frame.
It runs the press twice, the second time with `prefers-reduced-motion: reduce`. It fails when the motion breaks a rule:

- It lands on the box that the reduced run ends on, within half a pixel.
- It moves one way on `axis`, so a retreat past half a pixel fails as an overshoot or a bounce.
- It animates: the browser ran a geometry transition or animation, or the box changed on more than 2 frames. A busy runner can skip every frame of a short press, so the transition counts on its own.
- With reduced motion it jumps: no geometry transition or animation ran, CSS or script, and the box changed on at most 2 frames.

`steps` counts the frames that changed the box. A jump has 1.
A layout that settles a fraction of a pixel before the press, or in its frame, adds 1.
A script that moves the box in 3 steps fails, even with still frames between them.
A reduced speed of 120ms, the shortest token, shows a transition and several steps, so it still fails.
`between` counts every frame strictly between the first and the last box. It is a number to quote, not a rule.
A settled resting box lands between the ends, and that is no animation.

The step runs on web only, because a device has no frame sampler.
The measures keep each report under `motion`. Quote its numbers in the pull request of a motion change.
`notes-crud` proves the press feedback of `Add` this way.
For a sheet or a dialog, a test calls `expectMotion` from
[`motion.ts`](../../packages/journeys/testing/motion.ts) with its own interaction and undo.

## Data journeys

A data journey is one file, `features/<feature>/journeys/<id>.journey.ts`. It
calls `journey(title, steps)` from `@repo/journeys/testing/journey`, and its
steps come from the builders in `@repo/journeys/testing/steps`. The web run
registers it as a Playwright test. The native run compiles it to a Maestro
flow, so one journey runs on both platforms.

`tool(declared, input)` takes a command declaration, such as `createNote` in `packages/notes/contract/notes.ts`. `holds(record, field, values)` takes a record declaration, such as `noteRecord`. Each builder reads the names and the types from the contract, so a rename or a wrong field fails the type check. A command with `tool: 'none'` throws when the journey file loads.

Each step is data. `open`, `tap`, `fill`, `submit`, `see`, `gone`, `offline`,
`shot`, `tool`, `serverHolds` and `outcome` have a native form. `settled`, `holds`, `accessible`,
`advance` and a step on the second device have none. Mark such a step with `webOnly(...)`,
and the native compile leaves it out. A step with no native form and no mark
fails the compile, and the error names the step. A flow whose last `tap`, `fill`, `submit` or `tool` has no check after it on
the device fails too. A check is `see`, `gone` or `outcome`, and a flow with
none proves nothing about the act. The compile is `toMaestro` in
`tools/journeys/maestro.ts`. `tools/journeys/native.test.ts` runs it on a fake
device host.

A step acts on a target. `button(name)` and `link(name)` find an element by
its role and accessible name, `heading(name, level)` a heading,
`field(label)` and `fieldWith(label, value)` a field, and `text(value)`
visible text. A route change is a link, so a journey reaches it with `link`.
On native, `button` and `link` both match by text.

A journey never sleeps. A step may wait for a target, with a limit, and
`settled()` waits until no command of the device waits for the server.
`advance(ms)` moves the clock of the device forward and fires each timer that
comes due, such as a delay of the screen. A journey with an `advance` step
owns the clock of each device, and `packages/journeys/testing/journey.ts`
installs it before the first page loads. Any other journey runs on real time.
Its network is real, and a clock that jumps fires the timers of a retry before
the answer can come.
`packages/journeys/testing/journey.browser.test.ts` proves the step in a real
Chromium: it moves the clock past a timer of one minute.

On web, `offline(true)` takes the browser context off the network. Chromium
keeps an open WebSocket open and holds its traffic until `offline(false)`.
WebKit lets that traffic through. So on WebKit the runner closes each open
socket of the page, as a lost network does. The app opens it again when the
network comes back. The runner leaves the hot-reload socket of the dev server
open. When that socket closes, Vite's client reloads the page as soon as the
server answers. A reload drops each transaction that waits for the server. No
device in use has that socket. `journey.browser.test.ts` proves both in a
real WebKit.

The native run writes the flow to
`test-results/journeys/native/runs/<time>-<platform>/<id>.maestro.yaml` and runs
it on the opened device in parts. See [native journeys](#native-journeys).
It records each outcome with the taps and submits before it. A core journey whose outcome goes over the click budget fails,
with the rule of the web run in `@repo/journeys/types/budget`. The app ID comes
from `expo.ios.bundleIdentifier` or `expo.android.package` in the app's `app.json`.

A `tap`, `fill`, `see` or `gone` on a `fieldWith` target compiles to a script
step that calls the `device` object, such as
`evalScript: ${device.wait("label=\"Note title\" value=\"Milk\"", 10000)}`.
A `text` selector of a flow matches the label of a field, never its value. So
no flow step finds a field by its value. The native commands of `agent-device`
read `label="…" value="…"`. `device.wait`, `device.gone`, `device.fill` and
`device.press` call `agent-device wait`, `wait absent`, `fill` and `press`. A
`submit` stays `pressKey: Enter`.

The native flow does not prove what it leaves out. It runs the first device
only. It does not run axe or check the object pool. Read the
`Limits:` line of the journey header for the steps that it skips. A core journey uses the same format. Its literal steps start with `open('/')`,
then user actions and named `outcome` checks. It receives no development
organization cookie; it creates its account through the screens.

A PR that loses a step other than a `tap`, `fill` or `submit`, or moves one
into `webOnly`, waits for the owner. See [proof gates code](../principles/proof-gates-code.md#proof-decides-the-rest).

## Native journeys

Each native journey runs on the device that the caller opened from the
[device pool](./setup/native.md#the-device-pool), through `agent-device`. The
Maestro command line tool is not needed. A leased device has no app, so install
the build first. [Native journeys](./setup/native.md#native-journeys) gives the
order:

```sh
AGENT_DEVICE=<path> mise exec -- bun run native:build --platform ios --install
AGENT_DEVICE=<path> mise exec -- bun run journey --native ios
```

No CI job runs a native journey for now. An agent runs one from its session,
on a device of the shared pool. CL-596 adds a native check to local CI. A
native run with no native journey fails.

A journey in data form compiles to a Maestro flow. The first launch of a flow
clears the state of the app. Each later launch stops the app first and keeps
its state, so it is a relaunch. Each launch passes the launch arguments of the
run. `devOrganization` gives the run an organization of its own, except in a
core journey. The app sends it on the sync socket, on iOS only. See
`apps/native/lib/start.ts`. A debug build also gets `RCT_jsLocation`, its
bundle server, and `devApiOrigin`, its API. Both name the dev server at the
device port of the build machine. See
[the dev server link](./setup/native.md#the-dev-server-link). The flow writes
each name with a leading `-`, such as `-devOrganization`. `agent-device` passes
each name to the app as it is, and iOS reads an argument as `-name value`.

The runner drives the build that is on the device, so the device must have the
build of the sources. `native:build --install` records the fingerprint of the
build that it installs on the opened device. The runner compares that record
with the native fingerprint of the app now. When the device has no record, or a
record of another fingerprint, the runner runs no flow and names the install
command. The runner then checks that each dev server answers on this machine,
and links the dev servers to the build machine. See
[the dev server link](./setup/native.md#the-dev-server-link).

The `agent-device` daemon is on the pool machine. It refuses each script step of
a flow that it gets over the network, and a screenshot that it takes stays
there. So the runner cuts each flow into parts at each top-level `evalScript`,
`assertTrue` and `takeScreenshot` step, and runs the parts in order:

- Each stretch of device steps goes to the device as one flow file, with
  `agent-device replay --maestro`.
- Each `evalScript` step runs on this machine. The script gets `http.post`,
  `json`, `output` and the `device` object.
- Each `assertTrue` step checks its condition on this machine. The condition
  is false when its value is empty, `false`, `0`, `null` or `undefined`. A
  false condition fails the journey with the label of the step.
- Each `takeScreenshot` step saves the screen on this machine, with
  `agent-device screenshot`.

The first part that fails stops the journey. The runner refuses a script,
check or screenshot step inside another step. It also refuses a `runFlow` of
another file and a `runScript` step. Each refusal comes before the device gets
a step. A value such as `${output.held36}` in a device step gets its value on
this machine, before the device gets the step. A `${...}` that the runner
cannot read, such as one with nested braces, fails the step before the device
gets it. The cut is `flowOf` in `tools/journeys/flow-parts.ts`.

Each run writes its evidence to a folder of its own,
`test-results/journeys/native/runs/<time>-<platform>/`. It holds the flow of
each journey in data form and a folder `<id>/` for each journey. A run removes
no folder of another run, except the oldest beyond the last 10.

| File in `<id>/`    | What it holds                                                     |
| ------------------ | ----------------------------------------------------------------- |
| `output.txt`       | The output of each part, in order.                                |
| `parts/`           | The flow file of each stretch of device steps, by its first step. |
| `<name>.png`       | The screenshot of each `takeScreenshot` step.                     |
| `final-screen.png` | The screen after the last part, or after the part that failed.    |

A step with no native form carries `webOnly(step, reason)`. The compiler
refuses a web-only step with no reason, and a flow with no `see`, `gone` or
`outcome` step. The run prints the reason of each step that it leaves out.
`tools/journeys/maestro.test.ts` holds both rules.

`serverHolds(load, id, field, values)` asks the list tool of a load function what
the server holds for one group. It has the same form on web and on a device, and
it asks again for a short time. On a device, a `see` after a `fill` matches the
text that the flow typed. So `serverHolds` is the proof that the write left the
device.

A `tool` step calls `/mcp` on the API as the organization of the run. The runner
makes that call and the call of `serverHolds` on this machine, not on the
device. The check of each one runs on this machine too, so the device gets no
`assertTrue` step. So the write comes from outside the app. The `see` after it proves that
the write reached the device through the server. A refusal of the tool fails the
journey. `tools/journeys/native.test.ts` runs the runner on a fake device host.

An `offline` step runs on iOS and on Android. A simulator shares the network of
its host, so the runner cuts the forward of the dev server link instead, and
`offline(false)` starts it again. Only the run that started the forward may cut
it. See [offline steps](./setup/native.md#offline-steps-and-relaunch). The app
loads plain HTTP only from `localhost` and its subdomains, as set in
`apps/native/app.json`.

A known limit: a native run records only the result and the time of each try.
It does not measure a layout shift, clicks or axe. The device host also does
not record outcomes yet. So the budgets on this page hold on web only.

`tools/journeys/reach.ts` is the one place that states the reach rule. It
names the platforms that a change reaches:

- Every change reaches web.
- A change reaches native when it touches a native app, a native journey,
  `tools/native/` or a shared runtime package.
- A shared runtime package is a `type:package` package, or a feature that a
  native app depends on.
- A sensitive path alone reaches web only. A sensitive path is a file with the
  tier `one-way-door` in `.clutch/risk.yaml`.

A platform counts only when a native app declares that platform's app ID. The
ID is `expo.ios.bundleIdentifier` for iOS, or `expo.android.package` for
Android, in app.json. The template declares iOS only. A project that ships
Android adds its package.

<!-- kickoff: The end-to-end runner for each selected platform, the command to run the suite and one file, the health route, and the infrastructure failures that CI may retry. -->

## Contract references and coverage

`Contract:` lists comma-separated names from the root `contract.json`:
records such as `Note`, commands such as `notes/create`, or loads such as
`notes/of-space`. A doc path, a job name or an unknown name fails
`check-journeys`. This resolves names; the journey's assertions must still
prove the behavior.

`journey --all` fails if any feature with web screens lacks a web journey,
even when another feature has one. A repository without web screens and
without web journeys passes with an explicit notice that nothing ran.
Journey discovery supplies registration; `verification.json` can select a
flow for retained evidence, but does not need to repeat every journey command.

## First visual baseline

A new project or screenshot has no baseline yet. Run the journey locally to
inspect its shots in `test-results/visual/`. Push the PR. CI compares the
shots and fails on a missing baseline. It then keeps `visual-screenshots` in the
local CI logs of the PR's head commit. Run `mise exec -- bun run visual pull <pr>`
on the machine that runs local CI to unzip those CI shots into
`features/<feature>/journeys/__screenshots__/`. Inspect each PNG, commit it,
and push again. CI confirms the baseline. Use this same process for the
WebKit phone shots when switching engines. Baselines come from CI so the
rendering environment stays consistent; the first failed comparison is an
expected setup step. See [screenshots](./setup/verification.md#screenshots).
