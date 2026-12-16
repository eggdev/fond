# Changelog

## 2.57.0 (2026-12-16)

### Features

- Open Notes directly, search and edit in context on phone and desktop, and start generated features with the same shared collection and detail controls.

## 2.56.5 (2026-12-16)

### Fixes and maintenance

- Keep both hosts buildable when kickoff replaces Notes and pin the Relay Study 06 workspace reference.

## 2.56.4 (2026-12-16)

### Fixes and maintenance

- Start screens with the user's task, include named web and native hosts in design checks, and require matching phone and desktop evidence for each captured state.

## 2.56.3 (2026-12-16)

### Fixes and maintenance

- Revert "fix(design): start with the task and require paired screen evidence (#575)"

## 2.56.2 (2026-12-13)

### Fixes and maintenance

- Fix native `swipeRow` unmounting its `Pan` surface when the swipe tray mounts by keying `'tray'`, `'badge'`, and `'surface'`, driving armed badge opacity/scale through `Animation.style` so crisp white text stays at full opacity on armed fills, and hiding the tray from accessibility trees.

## 2.56.1 (2026-12-13)

### Fixes and maintenance

- Upgrade `swipeRow` to React Native's native UI-thread driver (`Animation.set` + critically-damped velocity-carrying springs), eliminating per-frame JS re-renders and adding directional lock cone, iOS edge-back guard, hysteresis, reverse-flick cancellation, and detent scale feedback.

## 2.56.0 (2026-12-13)

### Features

- Add the `swipeRow` dual-threshold mobile swipe-action primitive and document swipe-action vocabulary and defaults across `DESIGN.md`, `docs/design/interaction-defaults.md`, `docs/design/components.md`, `docs/design/data-display.md`, and `docs/design/inventory.md`.

## 2.55.1 (2026-12-12)

### Fixes and maintenance

- Choose controls by task and platform. Check existing projects for conflicting guidance and missing interactions with `clutch design audit`.

## 2.55.0 (2026-12-12)

### Features

- Share interaction defaults across kickoff, design and review. Run `clutch design audit` in an existing project to locate potential conflicts and check the evidence behind project guarantees before adopting the changes.

## 2.54.0 (2026-12-12)

### Features

- Record screen-specific owner ratings and support dedicated search and conversation history in kickoff trials.

### Fixes and maintenance

- Remove host CI agent-review runner, merge gates, and related CLI/docs references in favor of pre-CI author-session review

## 2.53.0 (2026-12-12)

### Features

- Add an opt-in kickoff benchmark for fresh builds, owner ratings, concurrent users and feature changes.

## 2.52.0 (2026-12-12)

### Features

- Add an optional product benchmark skill and scorecard for comparing first attempts across project revisions.

## 2.51.1 (2026-12-12)

### Fixes and maintenance

- Reuse installed browser dependencies on matching Spark runners and batch related review fixes.

## 2.51.0 (2026-12-11)

### Features

- Adopt Effect and Effect UI coding traits from devinjameson/effect-traits with mechanical Oxlint rules, lowerCamelCase stateless design-system helpers, namespace imports for multi-export modules, Option-based starter models, and PR review wiring.

## 2.50.6 (2026-12-11)

### Fixes and maintenance

- Start GitHub Actions runners together and refresh the queue as soon as a slot opens.

## 2.50.5 (2026-12-11)

### Fixes and maintenance

- Require the browser fixtures to reject when the tested operation fails.

## 2.50.4 (2026-12-11)

### Fixes and maintenance

- Remove idle waits from browser tests and journey shutdown.

## 2.50.3 (2026-12-11)

### Fixes and maintenance

- Stop PR body edits from cancelling in-flight CI runs.

## 2.50.2 (2026-12-11)

### Fixes and maintenance

- fix(local-ci): mount /var/lib/docker volume on Spark runner containers

## 2.50.1 (2026-12-11)

### Fixes and maintenance

- fix(local-ci): use in-flight counts instead of job-id TTL in runner pool

## 2.50.0 (2026-12-11)

### Features

- feat(ci): add host gate, Spark runner routing, merge driver & backoff
- feat(local-ci): add Nx HTTP remote cache and unified JIT runner pool

## 2.49.1 (2026-12-11)

### Fixes and maintenance

- fix(local-ci): stop 422 retry loops and mark quota limits permanent

## 2.49.0 (2026-12-10)

### Features

- feat(github): support `agent_review.gate: off` in `clutch.yaml` to disable the agent review merge gate

## 2.48.0 (2026-12-10)

### Features

- feat(design-system): magic link takes data and emits intents
- feat(design-system): the model picker, model arena and lead scoring blocks take their data and report each intent
- feat(screens): accept screens of an earlier head when no visible file changed since

### Fixes and maintenance

- fix(design-system): dim the secondary text of a disabled control

## 2.47.1 (2026-12-10)

### Fixes and maintenance

- Revert "chore(integration): combine open PRs #545, #546, #549 and #550 (CL-1993) (#551)"

## 2.47.0 (2026-12-09)

### Features

- feat(design-system): block empty actions and row links (CL-1602)
- feat(design-system): give FilterBuilder labels and RecordsTable a noun

## 2.46.0 (2026-12-09)

### Features

- feat(design-system): usage forecast says a save failed (CL-1989)

### Fixes and maintenance

- fix(design-system): new tiles, locale uptime, named sizes (CL-1990)
- fix(design-system): scatter opens late, adding a task waits (CL-1991)
- fix(design-system): honest states for the last L7 blocks (CL-1992)

## 2.45.0 (2026-12-09)

### Features

- feat(design-system): add a disabled role and drop opacity on L1 controls

## 2.44.0 (2026-12-09)

### Features

- feat(copy): check-copy fails error copy that names no next step, and scans the design system

### Fixes and maintenance

- fix(cli): budget the CLI-spawning tests, read gh's Actions logs, and fix the CI concurrency comment

## 2.43.2 (2026-12-09)

### Fixes and maintenance

- fix(cli): give the ticket dispatch tests a 30 s budget

## 2.43.1 (2026-12-09)

### Fixes and maintenance

- fix(journeys): stop WebKit offline steps reloading the page (CL-1931)

## 2.43.0 (2026-12-09)

### Features

- feat(design-system): BlockRevenueExplorer takes its months (CL-1188)
- feat(design-system): BlockChoroplethExplorer takes its regions (CL-1189)
- feat(design-system): BlockCustomerGalaxy takes its accounts (CL-1190)
- feat(design-system): BlockRevenueGlobe takes its payments (CL-1191)
- feat(design-system): BlockSemanticZoom takes its work (CL-1192)
- feat(design-system): BlockPivotBuilder takes its records (CL-1193)
- feat(design-system): BlockMarketTerminal takes its listings (CL-1194)
- feat(design-system): BlockMarketTerminal takes its words (CL-1195)
- feat(design-system): BlockPivotBuilder reports its layout (CL-1196)
- feat(gallery): the login page plays the server
- feat(design-system): issue tracker and priorities take data (CL-1601)
- feat(local-ci): run agent review in its own pool and order PR jobs by review
- feat(scope): let a design-system conversion bundle add 4,000 lines
- feat(ci): run the CI checks on GitHub Actions and keep agent review on local CI
- feat(design-system): give event calendar, gantt, filter builder labels

### Fixes and maintenance

- fix(design-system): let a native group title win over its aria-label
- fix(design-system): budget rows say what they show (CL-1197)
- docs(design-system): chart meta examples read like a product call

## 2.42.0 (2026-12-09)

### Features

- feat(ci): gate PRs on validate and agent review, and run journeys, secrets, commits and sast on main
- feat(design-system): a chart's empty state takes a next action

### Fixes and maintenance

- fix(design-system): answer the diff and records table review notes

## 2.41.0 (2026-12-09)

### Features

- feat(design-system): BlockHorizonChart takes its series (CL-1180)
- feat(design-system): BlockJourneyFlow takes its channels (CL-1181)
- feat(design-system): BlockAccountHealth takes its account (CL-1182)
- feat(design-system): BlockActivityTerrain takes its week (CL-1183)
- feat(design-system): BlockConnectedScatter takes its channels (CL-1184)
- feat(design-system): BlockExplodedView takes its screen (CL-1185)
- feat(design-system): BlockLineReplay takes its day (CL-1186)
- feat(design-system): BlockMetricExplorer takes its metrics (CL-1187)

### Fixes and maintenance

- fix(design-system): give the records table honest states and targets

## 2.40.0 (2026-12-09)

### Features

- feat(design-system): BlockKpiDrilldown takes its metrics (CL-1172)
- feat(design-system): BlockUsageForecast takes its meters (CL-1173)
- feat(design-system): BlockMetricsDashboard takes its figures (CL-1174)
- feat(design-system): BlockSmallMultiples takes its series (CL-1175)
- feat(design-system): BlockCohortRetention takes its cohorts (CL-1176)
- feat(design-system): the data model of BlockUptimeStatus (CL-1177)
- feat(design-system): BlockUptimeStatus takes its services (CL-1178)
- feat(design-system): BlockMrrWaterfall takes its revenue moves (CL-1179)

## 2.39.0 (2026-12-09)

### Features

- feat(design-system): give RadioGroup and CheckboxGroup a visible title. CommandSearch shows no placeholder unless the caller passes one.
- feat(design-system): a data API for the cartesian charts
- feat(design-system): the web and native frame of a chart
- feat(design-system): BarChart takes data, series and states
- feat(design-system): a line and area scene on the chart data API
- feat(design-system): shared chart tooltip and trace renderers
- feat(design-system): LineChart and AreaChart take data
- feat(design-system): scale charts read the data-scale roles
- feat(design-system): metas for ten chart components
- feat(design-system): login takes its layout and emits its intents

## 2.38.0 (2026-12-09)

### Features

- feat(design-system): SidebarNav and LoadingState take caller data
- feat(design-system): add metadata for the core primitives and menus
- feat(design-system): fold ix-accordion into Accordion
- feat(design-system): make pipeline-board a controlled component
- feat(design-system): make DataTable and FilterTable usable components
- feat(design-system): make comparison, diff table and file diff usable
- feat(design-system): make RecordsTable, DataGrid and Table usable
- feat(design-system): give carousel, resizable and onboarding metas
- feat(design-system): give code, stat, steps and timeline modules metas
- feat(design-system): give the calendar pickers metas, labels and locales
- feat(design-system): turn data-range-picker into a date-range-picker

### Fixes and maintenance

- fix(design-system): keep a toast.promise result, stack on hover only
- fix(journeys): judge reduced motion by the frames that moved
- fix(github): merge a stack's bottom PR with no manual unstack

## 2.37.1 (2026-12-09)

### Fixes and maintenance

- fix(local-ci): say why the agent review CLI failed

## 2.37.0 (2026-12-09)

### Features

- feat(design-system): give Kanban its gallery page with every state

## 2.36.0 (2026-12-09)

### Features

- feat(pr): `bun run pr land` lands a verified low or medium-risk change straight on main under Sprig, and `pr merge` leaves the release and deploy to the promoter while Sprig is on
- feat(local-ci): finish moved main runs, coalesce to the newest head, and test one main commit on request
- Add the Sprig promoter: `bun run sprig tick | watch | status` moves the verified branch to each commit that local CI passed, deploys it, releases on quiet green, and reruns, bisects and reverts a red commit. `clutch metrics` gains a Sprig row.

### Fixes and maintenance

- Local CI gives a free slot to a main job before any pull request job, so Sprig's verification of a landing never waits behind a backlog of pull requests.
- The Sprig service runs `origin/main` while the verified commit predates the promoter, so its first start does not fail.
- The Sprig install guide says the promoter service runs the code of the verified branch.

## 2.35.0 (2026-12-09)

### Features

- feat(design-system): take overridable labels for the generic words

## 2.34.0 (2026-12-09)

### Features

- feat(design-system): one Button name per look, a disabled look, and Button's radius and label on the role scale (8px, 15px) everywhere

## 2.33.0 (2026-12-09)

### Features

- feat(design-system): fold ix pagination and dropdown into the winners

## 2.32.0 (2026-12-09)

### Features

- feat(design-system): BlockBudgetVariance takes its spend (CL-1171)
- feat(design-system): two-factor setup takes data and emits intents

## 2.31.0 (2026-12-09)

### Features

- feat(design-system): give TextArea a monospace face

## 2.30.0 (2026-12-09)

### Features

- feat(design-system): give Kanban the component contract

Kanban callers change: `onColumnsChange(columns)` becomes
`onMove(move, columns)`, where `move` (`KanbanMove`, formerly `KanbanMoveInfo`)
names the card, its column and index before and after. `label` is
required and names the board. A board without `onMove` is read-only. New props:
`status`, `errorMessage` and `onRetry` for loading and error, `pending` for
cards whose move waits for an answer, and `labels` for the generic words.

## 2.29.1 (2026-12-09)

### Fixes and maintenance

- fix(design-system): read tokens in four L1 web style files

## 2.29.0 (2026-12-09)

### Features

- feat(design-system): shared states for the analytics blocks (CL-1170)

## 2.28.0 (2026-12-09)

### Features

- feat(design-system): fold Sonner into Toast and Toaster

## 2.27.0 (2026-12-09)

### Features

- feat(design-system): fold ix-drawer into Sheet and Empty into EmptyState

## 2.26.1 (2026-12-09)

### Fixes and maintenance

- refactor(design-system): env and webhook boxes move onto TextArea

## 2.26.0 (2026-12-09)

### Features

- feat(design-system): fold the ix modal, popover, accordion and button

## 2.25.2 (2026-12-09)

### Fixes and maintenance

- fix(issues): overflow full phase ranges to CL-9000, read 4-digit ids in the flake hunt, and quarantine one flaky workflow generator test (CL-9000)

## 2.25.1 (2026-12-09)

### Fixes and maintenance

- docs(design): name Select over IxDropdown and Sheet over IxDrawer

## 2.25.0 (2026-12-09)

### Features

- feat(design-system): SidebarItem links, Slider track and Skeleton sizes

## 2.24.2 (2026-12-09)

### Fixes and maintenance

- fix(design-system): drop the InputOTP error look during a check

## 2.24.1 (2026-12-09)

### Fixes and maintenance

- fix(design): block chrome on tokens, with touch targets (CL-1153)

## 2.24.0 (2026-12-09)

### Features

- feat(gallery): a simulator that answers component intents (CL-1154)

## 2.23.0 (2026-12-09)

### Features

- feat(design-system): fold ix-otp-input into InputOTP

## 2.22.1 (2026-12-09)

### Fixes and maintenance

- fix(ui): compose product screens from the design system

## 2.22.0 (2026-12-09)

### Features

- feat(design): a fixtures section that only samples load (CL-1152)

## 2.21.0 (2026-12-09)

### Features

- feat(design): blocks join the design system (CL-1151)

## 2.20.0 (2026-12-09)

### Features

- feat(design): data roles and private variables in theme.css (CL-1150)

## 2.19.0 (2026-12-09)

### Features

- feat(design-system): fold textarea into TextArea

## 2.18.1 (2026-12-09)

### Fixes and maintenance

- fix(tooling): run the tests on the pinned bun (CL-1106)

## 2.18.0 (2026-12-09)

### Features

- Make the design docs a closed chooser an agent can follow without asking. `docs/design/components.md` indexes the whole inventory by job and names the product choice for each duplicate. Each component's topic file lists every variant and size that exists, with when to use it against its alternative, a correct and an incorrect example from real code, and a flowchart that asks the safety question first. `docs/design/tokens.md` holds the layer rule and a flowchart for each background, text and border role, and `DESIGN.md` warns that Tailwind defaults compile to nothing. The design-proposal skill now builds one choosing view with a recommendation and a one-word question, and runs a design-foundations review before the owner sees it. A demo proposal for the notes screen waits at `/gallery/proposal-notes-list`. `Skeleton` reads on a card. `validate` now enforces these docs. `check-file-size` holds `DESIGN.md` under 100 lines and each `docs/design/` topic page under 150. `check-design-system` also reads the component name that starts a chooser table cell, and fails on an inventory that leaves out a module. The Components section of `DESIGN.md` keeps only `block-*` and `ix-*` modules outside the system. `check-proposals` fails on a live record without its question, recommendation, directions table or findings table.

## 2.17.1 (2026-12-09)

### Fixes and maintenance

- refactor(design-system): promote ix-kanban to the kanban component

## 2.17.0 (2026-12-09)

### Features

- Lint the common UI mistakes that a machine can see in product code: loading as plain text, a placeholder as the only label, an icon button with no name, a switch named only by aria-label beside a title, and vague button labels. check-copy also rejects "simply" and "easily".

## 2.16.0 (2026-12-09)

### Features

- Teach `clutch doctor` the product and UX capabilities: ux_thesis, product_bar, screens_evidence, verification_enforced, copy_check, proposals_gate and design_metadata. A `yaml` detect rule takes an `in` list of the values that pass.

## 2.15.0 (2026-12-09)

### Features

- Check in validate that AGENTS.md leads with the product links, the UX thesis keeps its sections, and the principles index lists the product bar.

## 2.14.0 (2026-12-09)

### Features

- Hold a visible change in `pr merge` until its Intent names an adopted design proposal, the proposal itself, or a `routine:` reason.

## 2.13.0 (2026-12-09)

### Features

- Add the design-system machinery: `<name>.meta.ts` component metadata, `repo-components/no-restyle`, metadata limits, a class lint that reads the theme roles, a style-object lint, platform-correct raw-element suggestions, and a blocking `check-design-system` and `check-design-tokens` with one shrink-only baseline keyed by file, rule and text (CL-614).

## 2.12.0 (2026-12-08)

### Features

- Capture screenshots once per appearance mode of the product, add auth screen shots, and say how to show native-only and stacked changes. Local CI runs its self-hosted jobs again: the image owns `~/.cache`, only a Docker-in-Docker job binds the checkout, and the checkout keeps a loose ref so git finds it.

## 2.11.0 (2026-12-08)

### Features

- Local CI's agent review reads the screens of a user-visible change: it fetches refs/clutch/screens/<branch>, gives the reviewer the head and base screens, DESIGN.md and docs/design/ux.md, and asks for a product-craft pass.

## 2.10.1 (2026-12-08)

### Fixes and maintenance

- Make `check-copy` a blocking check, and make the drawer instant under reduced motion like every other speed token (CL-1011).

## 2.10.0 (2026-12-08)

### Features

- Add `bun run pr shots <number>`, capture the screens in `pr open`, and add the screens gate: `pr status` and `pr merge` refuse a user-visible change without screens of its head or `Screens: none (<reason>)`.

## 2.9.0 (2026-12-08)

### Features

- Add the `ux` friction kind for defects seen on screen, an observed `check-copy` that rejects filler and internal words in product copy, a `motion` journey step that proves an animation lands, moves one way and jumps under reduced motion, and lint messages that say what to use instead and why.

## 2.8.0 (2026-12-08)

### Features

- Add the screens capture library: it selects the journeys of user-visible changes, keeps their phone and desktop shots, puts them on refs/clutch/screens/<branch> and renders the PR body's Screens section.

## 2.7.0 (2026-12-08)

### Features

- Enforce the verification gate by default, refuse a merge without a finished agent review of the head, and refuse a direct merge in the agent hooks.

## 2.6.0 (2026-12-08)

### Features

- Upgrade the baseline workspace shell, standalone auth screens, notes screens, categorized gallery index, and feature generator template to match DESIGN.md, and enforce explicit Button variants in product code.
- Add DESIGN.md and docs/design/ usage guides, separate dark surface elevation tokens, honor Button primary shorthand, and extend Effect UI .class() token linting.
- Port the rest of the Effect gallery to StyleX and Fabric: calendars and date pickers, menus, popovers, command, toasts, tabs, one-time codes, carousel, scroll area, resizable panels, navigation and mega menus, sidebar, file, phone and inline-edit inputs, items, data tables, and the AI, interaction and chart families. Fix existing charts, overlays, forms and onboarding steppers so each matches its source within 0.2%, and record the intentional differences in the styling guide.

`Button` takes an `icon` drawn before its label and an `accessibleName` for repeated labels, on web and native.

- Adopt the source gallery’s dark Linear palette in both appearance modes. Add StyleX and Fabric components for forms, navigation, feedback, overlays, onboarding, and charts, with interactive samples in the web and native galleries.
- Turn agent guidance toward the product. `AGENTS.md` now leads with ownership and the product bar. A new UX thesis seed (`docs/design/ux.md`) holds the reference product, screen jobs, honest states, copy rules and the done list, and kickoff fills it. A new principle, [hold the product bar](docs/principles/product-bar.md), carries the doctrine to every project. `DESIGN.md` gives each load-bearing rule its reason and lists common UI mistakes, review gains a product craft rubric, `theme.css` states the measured contrast of its critical tokens, and a new visible feature starts from an adopted design proposal.

### Fixes and maintenance

- Document the Linear-inspired native/mobile floating tab bar and navigation switcher (`MobileTabBar`) in `DESIGN.md` and `docs/design/mobile-navigation.md`.

## 2.5.1 (2026-12-05)

### Fixes and maintenance

- Apply the three-day minimum release age to Effect packages again.
- feat(design-system): style Button, List and TextField with StyleX, and generate their native styles

## 2.5.0 (2026-12-05)

### Features

- feat(design-system): add the native style emitter

## 2.4.2 (2026-12-05)

### Fixes and maintenance

- test(design-system): pin native Button, List and TextField styles

## 2.4.1 (2026-12-05)

### Fixes and maintenance

- fix(dev): fall back only on Serve errors; test stop cleanup order

## 2.4.0 (2026-12-05)

### Features

- Share each dev app privately when Tailscale is available.

## 2.3.0 (2026-12-05)

### Features

- Serve local development apps over HTTPS by default.

## 2.2.4 (2026-12-05)

### Fixes and maintenance

- Discover verification flows from executable config and check Markdown directory links.
- fix(deps): move the minimatch override to 11.0.10

## 2.2.3 (2026-12-03)

### Fixes and maintenance

- Expose `revision` on `GET /health` when `APP_REVISION` is set, and upgrade `tools/deploy.ts` and the `clutch.yaml` `deploy:` schema with JSON `/health` revision parsing, bounded rollout polling (`waitSeconds`), custom post-deploy `verify` commands (`DEPLOY_URL`, `DEPLOY_SHA`), and standalone `bun tools/deploy.ts verify`.

## 2.2.2 (2026-12-03)

### Fixes and maintenance

- Keep `factory/` (workflows, agents, scorers, models, and a clean local starter runner) during `kickoff-strip`, removing only `factory/benchmarks/` and keeping `factory_as_code: adopted`.

## 2.2.1 (2026-12-03)

### Fixes and maintenance

- Wire verified factory workflows (`plan`, `implement`, `review`) into `.clutch/phases.yaml`, `clutch tickets dispatch`, `clutch workflow run --ticket`, and the `deliver` skill, and isolate BetterAuth into `<name>-auth<ext>` to prevent `SQLITE_BUSY_SNAPSHOT` under concurrent writes.

## 2.2.0 (2026-12-03)

### Features

- Ship Phases 1–5 of the software factory architecture (`CL-1002`–`CL-1009`), switch TypeScript compilation to `tsrs`, and accelerate local CI and `validate`:

- Add LemmaScript-verified factory workflows (`plan`, `implement`, `review`), Effect workflow runner/CLI, and `@tools/generators:workflow` / `workflow-step`.
- Remove hardcoded Clutch branch/ticket leakage from downstream projects, harden validation flakes, and codify native/EAS/SimLock preflight checks.
- Switch storage to native Effect SQL + SQLite with BetterAuth and replace the custom client DB stack with Effect `KeyValueStore`.
- Port curated `effectcn` core web/native adapters (split per component) with automated adapter parity checks.
- Add LemmaScript-verified application workflows over SQLite and Outbox (`@repo/sync`).
- Replace `tsgo` and Vite's tsc checker with `tsrs`, add sticky local-CI caches and proof receipt caching, shard CLI/tools/lint-policy tests, parallelize skill tests and web journeys, and cap task/browser concurrency by CPU cores and system RAM.

### Fixes and maintenance

- Clarify in `docs/contributing/project-intent.md` that while `KICKOFF.md` exists this repository is the starter template with no deployed user database, and `main` becomes production once kickoff finishes.

## 2.1.3 (2026-12-02)

### Fixes and maintenance

- Upgrade Effect to 4.2.0 and take Effect UI from `effect/ui`, `effect/ui/html` and `effect/ui/kit`, with `@effect/ui-native` 4.2.0 from npm. It drops the commit-snapshot pins and the `@effect/ui` override.

## 2.1.2 (2026-12-02)

### Fixes and maintenance

- Move `cross-spawn` to 7.1.2 and `node-forge` to 1.4.4 to clear their advisories, and drop the `cross-spawn` entry from the accepted advisories.

## 2.1.1 (2026-12-02)

### Fixes and maintenance

- `clutch worktree prune` also removes a clean checkout whose changes are all in the base once it has gone unused for 24 hours, such as a lane merged through an integration PR or a review checkout, and deletes its branch.

## 2.1.0 (2026-12-01)

### Features

- Make a new product's first ship hands-off: the deploy after `pr merge` reads `deploy:` from the tip it deploys, `clutch risk` lets kickoff's strip through on the starter, `tools/kickoff-remove-example.ts` removes the notes example in one command, `tools/prereqs.ts` reports what each missing tool blocks, and `tools/kickoff-proof.ts` proves the copy-to-first-feature path.
- Add local CI repository onboarding, durable status retries and owned dev resource sweeping.
- A new product no longer carries local CI or the factory tree: the kickoff strip removes `apps/local-ci/` and `factory/`, and the Clutch-only checks pass when their files are absent. `pr merge` trusts an agent review from its comment and its `agent-review` status alone, so it works on any machine. The new observed `check-ticket-ids` keeps ticket ids out of shipped source, and issue ids may take 4 digits.

## 2.0.2 (2026-12-01)

### Fixes and maintenance

- Prove again that public mode writes nothing through MCP, narrow knip to the template's building blocks, and align the security pass, metrics and `visual pull` docs with local CI.

## 2.0.1 (2026-12-01)

### Fixes and maintenance

- Make the path from the template to the first generated feature work without patches.
- Move maintenance to T3 schedules, read local CI evidence, and block production audits only on high and critical advisories.
- Native Back and the iOS edge swipe return from the notes page to Home again.

## 2.0.0 (2026-12-01)

### Breaking changes

- Replace the One and React starter with Effect UI web and native apps over shared Effect models and durable sync services. Existing projects need a coordinated manual UI migration when adopting this template version. Automatic project synchronization is retired.

### Features

- feat(cli): add the shared ticket store commands (CL-317)
- feat(cli): add the ticket store and its rules (CL-317a)
- feat(cli): start a thread when a phase of a ticket is ready (CL-318)
- feat(pr): open and babysit the pull requests of a ticket (CL-319)
- feat(cli): add the Triage, Build and Deploy phases (CL-319a)
- feat(native): drive the opened pool device through agent-device (CL-498)
- feat(native): find or make a build on the build machine (CL-499)
- feat(native): find or make the native build and install it (CL-499)
- feat(journeys): compile native steps for agent-device (CL-594)
- feat(journeys): run native journeys in parts on a pool device (CL-594)
- feat(native): point kickoff, the hooks and doctor to the device pool (CL-595)
- feat(journeys): run native offline steps and keep each run's evidence (CL-945)
- feat(native): run native journeys through a device port on the build machine (CL-954)
- Run default-branch push checks on local CI and document local runner onboarding.
- Run agent review with the host's logged-in CLI instead of GitHub Actions.
- feat(kickoff): ask only decisions, close on the first feature (CL-966)
- feat(api): add an explicit public, no sign-in mode (CL-969)
- feat(github): open, judge and merge PRs with no GitHub Actions
- feat(github): revert, read failures and rerun with no GitHub Actions
- feat(github): trust only a verified agent review
- feat(local-ci): run the CI jobs on the owner's machine (CL-315)
- feat(deploy): deploy locally, off GitHub Actions (CL-958)
- feat(release): release locally, off GitHub Actions (CL-957)

### Fixes and maintenance

- perf(sync): make the cost of a pool change follow what changed (CL-588)
- Keep dev servers and tailnet previews owned by their checkout through restarts and teardown.
- fix(cli): `clutch tickets phases` and `phases --check` no longer create the ticket store
- ci(sast): run Semgrep on this repository (CL-316)
- ci(native): remove the GitHub Actions native jobs (CL-497)
- refactor(native): remove the unused Maestro launcher (CL-498)
- fix(native): close the review findings of the pool stack (CL-597)
- fix(api): make production identity fail closed (CL-930)
- Count only additions toward PR scope, observe prose and test timing findings, configure bundle limits, and remove the Dafny toolchain.
- feat(native): declare the Android app ID and file its blockers (CL-945)
- refactor(client): give the Effect UI web and native builds one shape (CL-948)
- chore(deps): accept cross-spawn advisory until 7.1.x (CL-951)
- docs(architecture): name .journey.ts as the only journey format (CL-953)
- fix(journeys): restore email proof and safe dev cleanup (CL-963)
- fix(native): theme header and safe areas, fit headings, align insets (CL-972)
- fix(deps): clear ws and minimatch advisories (CL-980)
- fix(deps): clear terser advisory (CL-981)
- chore(tracker): file the device pool issues (CL-497 to CL-596)
- chore(tracker): file the device pool follow-ups, block CL-596
- chore(tracker): file the timer and merge judge issues (CL-324, CL-325)
- chore(tracker): file the shared ticket store issues (CL-317 to CL-323)
- Run phone journeys in WebKit and enforce contract names and web screen coverage in the shared journey format.
- fix(kickoff): strip Clutch records from a template copy (CL-936)
- Discover only shared journey declarations and document the WebKit lane and first visual baseline workflow.
- chore(checks): set the PR size limit back to 1,000 lines (CL-593)
- fix(sync): save the actor of each waiting transaction (CL-587)

## 1.26.7 (2026-11-20)

### Fixes and maintenance

- fix(sync): move the sender past its accepted event, and more (CL-592)

## 1.26.6 (2026-11-20)

### Fixes and maintenance

- fix(sync): prove the wake on real Postgres, lock migrations (CL-920)

## 1.26.5 (2026-11-20)

### Fixes and maintenance

- fix(sync): apply a trimmed transaction once, and cap a push (CL-591)

## 1.26.4 (2026-11-20)

### Fixes and maintenance

- fix(sync): drop the records of a load that was cut off (CL-586)

## 1.26.3 (2026-11-20)

### Fixes and maintenance

- fix(sync): give a connection its live reader once its start is known (CL-590)

## 1.26.2 (2026-11-20)

### Fixes and maintenance

- fix(sync): close an open sync socket when its session ended (CL-585)

## 1.26.1 (2026-11-20)

### Fixes and maintenance

- fix(sync): log each wake that the timed read finds lost (CL-584)

## 1.26.0 (2026-11-20)

### Features

- feat(sync): deliver live deltas across server processes (CL-918)

## 1.25.1 (2026-11-20)

### Fixes and maintenance

- fix(sync): tie the local database to its user (CL-919)

## 1.25.0 (2026-11-20)

### Features

- feat(sync): trim the event log and reload a client behind it (CL-917)

## 1.24.0 (2026-11-20)

### Features

- feat(sync): load a group from the last state of its records (CL-583)

## 1.23.11 (2026-11-20)

### Fixes and maintenance

- fix(sync): save only the changed records, from one writer tab (CL-578)
- fix(sync): keep a deleted record deleted after an old backfill (CL-576)
- fix(sync): keep each waiting transaction in its own row (CL-575)

## 1.23.10 (2026-11-20)

### Fixes and maintenance

- refactor(sync): split the confirmed records out of the pool (CL-579)

## 1.23.9 (2026-11-20)

### Fixes and maintenance

- fix(checks): count the size label as check-scope does (CL-582)

## 1.23.8 (2026-11-20)

### Fixes and maintenance

- fix(checks): leave migration snapshots out of the PR size count (CL-582)

## 1.23.7 (2026-11-20)

### Fixes and maintenance

- fix(sync): send the history of a new eager group (CL-581)

## 1.23.6 (2026-11-20)

### Fixes and maintenance

- fix(sync): send a group backfill in pages, and limit one push (CL-577)

## 1.23.5 (2026-11-20)

### Fixes and maintenance

- fix(sync): tell the clients of a group when a record leaves it (CL-530)

## 1.23.4 (2026-11-20)

### Fixes and maintenance

- fix(sync): recover from a socket drop and a failed save (CL-574)

## 1.23.3 (2026-11-18)

### Fixes and maintenance

- revert: chore(clutch): file the project differences of a sync

## 1.23.2 (2026-11-18)

### Fixes and maintenance

- chore(clutch): file the project differences of a sync

## 1.23.1 (2026-11-17)

### Fixes and maintenance

- fix(gardening): one changeset, and the proposals step runs (CL-565)

## 1.23.0 (2026-11-17)

### Features

- feat(github): record how each pull request was verified (CL-558)

### Fixes and maintenance

- docs(harness): list two escape hatches in the table (CL-564)

## 1.22.1 (2026-11-17)

### Fixes and maintenance

- fix(docs): one reviewer in the adopt steps, and an even seed (CL-563)

## 1.22.0 (2026-11-17)

### Features

- feat(tools): start a new check in observe mode (CL-559)

### Fixes and maintenance

- fix(ci): push the gardening branch with the Git hooks off (CL-562)

## 1.21.0 (2026-11-17)

### Features

- feat(babysit): ask the owner after three failed fixes (CL-557)

## 1.20.0 (2026-11-17)

### Features

- feat(tools): fix or delete a flaky test, with no renewal (CL-556)

## 1.19.0 (2026-11-17)

### Features

- feat(review): apply the review rules that the diff triggers (CL-553)

## 1.18.1 (2026-11-17)

### Fixes and maintenance

- fix(merge): count each added line of a gardening rule patch (CL-561)

## 1.18.0 (2026-11-17)

### Features

- feat(sync): prove the contract claims nightly with a new seed (CL-555)

## 1.17.0 (2026-11-17)

### Features

- feat(merge): the owner approves a rule that gardening proposes (CL-554)

## 1.16.3 (2026-11-17)

### Fixes and maintenance

- fix(release): write a changeset that passes the format check (CL-560)

## 1.16.2 (2026-11-17)

### Fixes and maintenance

- test(merge): guard the revert of the guardrail hold (#282)

## 1.16.1 (2026-11-16)

### Fixes and maintenance

- fix(ci): push bot branches without the local push hook (CL-496)

## 1.16.0 (2026-11-16)

### Features

- feat(tools): fail a package whose contract has no proof (CL-552)

## 1.15.2 (2026-11-16)

### Fixes and maintenance

- fix(repo): return the stored row or fail (CL-492)

## 1.15.1 (2026-11-14)

### Fixes and maintenance

- revert: feat(merge): hold a guardrail change that no issue names (CL-494)

## 1.15.0 (2026-11-14)

### Features

- feat(deploy): revert an auto-merged PR when production fails (CL-495)

## 1.14.1 (2026-11-14)

### Fixes and maintenance

- fix(journeys): fail a journey on its first failed run

## 1.14.0 (2026-11-14)

### Features

- feat(merge): hold a guardrail change that no issue names (CL-494)

## 1.13.5 (2026-11-14)

### Fixes and maintenance

- fix(merge): compare each data journey step but a tap (CL-490)

## 1.13.4 (2026-11-14)

### Fixes and maintenance

- fix(doctor): compare the live ruleset with the ruleset file (CL-493)

## 1.13.3 (2026-11-14)

### Fixes and maintenance

- fix(merge): hold a PR that weakens a data-form journey (CL-490)

## 1.13.2 (2026-11-14)

### Fixes and maintenance

- chore(clutch): file the findings of the factory council review

## 1.13.1 (2026-11-14)

### Fixes and maintenance

- ci(flake-hunt): count first-run failures of each journey (CL-533)

## 1.13.0 (2026-11-13)

### Features

- feat(sync): prove contract claims on generated inputs (CL-532)

## 1.12.1 (2026-11-13)

### Fixes and maintenance

- fix(lint): look through a cast and bind in the layout rule (CL-551)

## 1.12.0 (2026-11-13)

### Features

- feat(tools): fail a server-rendered route with no reason (CL-542)

## 1.11.1 (2026-11-13)

### Fixes and maintenance

- fix(lint): fail matchMedia or the window under a local name (CL-550)

## 1.11.0 (2026-11-13)

### Features

- feat(lint): fail a component that reads the window width (CL-541)

## 1.10.0 (2026-11-13)

### Features

- feat(primitives): name the journey of each invariant (CL-536)

## 1.9.3 (2026-11-13)

### Fixes and maintenance

- docs(decisions): keep the checks with no cap or monthly target (CL-527)

## 1.9.2 (2026-11-13)

### Fixes and maintenance

- docs(checks): limit the time rule to the time of a run (CL-548)

## 1.9.1 (2026-11-13)

### Fixes and maintenance

- fix(tools): keep the count of the contract check, and name a check that wrote no findings (CL-547)

## 1.9.0 (2026-11-13)

### Features

- feat(cli): report the time of the agent loop in clutch metrics (CL-535)

## 1.8.0 (2026-11-13)

### Features

- feat(tools): give check findings stable ids and a JSON form (CL-534)

## 1.7.4 (2026-11-13)

### Fixes and maintenance

- docs(principles): show the check that holds each principle (CL-531)

## 1.7.3 (2026-11-13)

### Fixes and maintenance

- docs(ci): list the iOS lane variable in the escape hatch table (CL-485)

## 1.7.2 (2026-11-13)

### Fixes and maintenance

- fix(ci): start the iOS lane only where a repository turns it on (CL-484)

## 1.7.1 (2026-11-13)

### Fixes and maintenance

- chore(clutch): file the follow-ups of the 2026-11-12 merge day

## 1.7.0 (2026-11-12)

### Features

- feat(review): list the owner findings of merged pull requests in the weekly digest (CL-472)

## 1.6.0 (2026-11-12)

### Features

- feat(risk): ask the owner only for what cannot be paid back (CL-463)

## 1.5.0 (2026-11-12)

### Features

- feat(pr): hold a pull request that makes a contract break (CL-464)

## 1.4.0 (2026-11-12)

### Features

- Hold a migration for the owner only when its SQL can lose data, and take policy docs out of the hard core.

## 1.3.0 (2026-11-12)

### Features

- Hold a PR that removes a screen or route, and tie a new feature to a user goal from project intent.

## 1.2.0 (2026-11-12)

### Features

- Deploy each green main, prove the core journeys on production, and fail a project that ships with no deploy.
- feat(deploy): deploy green main and prove it on production

## 1.1.0 (2026-11-12)

### Features

- Take agent review and the visual verdict out of the merge decision.
- Replace the design stop with a hand-test marker, and fail a pull request over its scope limit.

## 1.0.2 (2026-11-12)

### Fixes and maintenance

- fix(journeys): start the native lanes only for a change that can reach the app (CL-474)

## 1.0.1 (2026-11-12)

### Fixes and maintenance

- chore(clutch): file the findings of the council review

## 1.0.0 (2026-11-12)

### Breaking changes

- feat(contract)!: declare each package once in a contract, and derive the checks, the manifest and the agent tools from it
- feat(app)!: ship one universal client on One with Expo and React Native, with a universal design system, a SQLite local database on a device, and a first-screen check that reads each built page

### Features

- Let a sensitive path leave the owner's hold when its journeys exist, and hold a PR on a failed native journey.

## 0.70.0 (2026-11-12)

### Features

- Let a sensitive path leave the owner's hold when its journeys exist, and hold a PR on a failed native journey.

## 0.69.0 (2026-11-12)

### Features

- Take agent review and the visual verdict out of the merge decision.

## 0.68.0 (2026-11-12)

### Features

- Let the server merge a green agent PR with no session, and stop open review threads holding a merge.
- Add the system-review skill, a fixed council review of how well a project ships with its owner hands off.

## 0.67.0 (2026-11-12)

### Features

- Let the server merge a green agent PR with no session, and stop open review threads holding a merge.

## 0.66.0 (2026-11-12)

### Features

- Hold a PR that weakens a journey or budget, by a deterministic comparison, and make model review findings advisory.

## 0.65.0 (2026-11-12)

### Features

- Remove the revert brake, and stop sending an unanswered PR comment to the owner.

## 0.64.1 (2026-11-12)

### Fixes and maintenance

- fix(lint): count outcome as an assertion in a core journey

## 0.64.0 (2026-11-08)

### Features

- Fail a journeys run that tests nothing when a feature ships a screen.

## 0.63.0 (2026-11-08)

### Features

- feat(pr): reach the owner in the session's thread, with pr ask as the fallback (CL-445)

## 0.62.0 (2026-11-08)

### Features

- feat(journeys): add core journey without and an inbox helper

## 0.61.0 (2026-11-08)

### Features

- feat(journeys): run core journeys on every device with budgets (CL-442)

## 0.60.2 (2026-11-07)

### Fixes and maintenance

- test(access): warm PGlite before the first access test (CL-448)

## 0.60.1 (2026-11-07)

### Fixes and maintenance

- test(cli): await the intake check before its repo is removed (CL-450)

## 0.60.0 (2026-11-07)

### Features

- feat(journeys): ship the core journey catalog (CL-440)

## 0.59.0 (2026-11-07)

### Features

- feat(pr): merge, watch main and revert in the delivering session (CL-436)

## 0.58.0 (2026-11-07)

### Features

- chore(tools): remove check-test-integrity and its allow list

### Fixes and maintenance

- docs(principles): proof gates code, and the owner gates the product (CL-439)

## 0.57.0 (2026-11-07)

### Features

- docs(principles): add the single-page app principle

## 0.56.5 (2026-11-06)

### Fixes and maintenance

- chore(risk): hold every auto-merge file for the owner

## 0.56.4 (2026-11-06)

### Fixes and maintenance

- chore(automerge): name the owner whose approval merges

## 0.56.3 (2026-11-06)

### Fixes and maintenance

- fix(auto-merge): merge after an approval and merge stacked PRs

## 0.56.2 (2026-11-06)

### Fixes and maintenance

- fix(auto-merge): let owner approval lift only the tier and findings

## 0.56.1 (2026-11-06)

### Fixes and maintenance

- fix(sync): format the sync changeset in the project's style

## 0.56.0 (2026-11-06)

### Features

- feat(auto-merge): merge a PR that the owner approved

## 0.55.1 (2026-11-05)

### Fixes and maintenance

- chore(clutch): file the gaps that the Neighborhood sync found

## 0.55.0 (2026-11-05)

### Features

- feat(metrics): report Warp's autonomy, cycle time and reverts (CL-141)
- feat(tools): cap every AGENTS.md at 20 lines, and add nested agent rules for tools (CL-307)
- feat(cli): run the project check in a new worktree (CL-312)
- feat(cli): add clutch verify post and the verify agent (CL-313)
- feat(cli): add clutch agent and 5 stage agent prompts (CL-314)
- feat(cli): run a factory scorer on a Qwen judge (CL-426)
- feat(cli): add clutch bench to compare models on pinned tasks (CL-427)
- feat(cli): add the factory tree schema and its check (CL-514)
- feat(doctor): add factory_as_code and a starter tree with sync (CL-515)
- feat(cli): link each agent file to the docs it must read (CL-516)
- feat(cli): name the factory intake labels and states (CL-517)

### Fixes and maintenance

- chore(clutch): file the factory stack test week issues

## 0.54.1 (2026-11-04)

### Fixes and maintenance

- fix(journeys): list the web apps in a fixed order (CL-434)

## 0.54.0 (2026-11-04)

### Features

- feat(review): hold for the owner only the hard core (CL-419)
- feat(babysit): babysit every agent PR from a workflow (CL-420)

## 0.53.7 (2026-11-04)

### Fixes and maintenance

- chore(clutch): record a journeys run.test flake

## 0.53.6 (2026-11-04)

### Fixes and maintenance

- ci(sync): run the Clutch sync only when a person starts it

## 0.53.5 (2026-11-04)

### Fixes and maintenance

- fix(tools): take Neighborhood's fixes to managed files (CL-425)

## 0.53.4 (2026-11-04)

### Fixes and maintenance

- docs(skills): name both reasons a Decide step skips

## 0.53.3 (2026-11-04)

### Fixes and maintenance

- ci(sast): run SAST in one job, and skip a docs-only PR (CL-422)
- ci(labels): compute the risk tier in the labels workflow (CL-423)
- ci(auto-merge): find the pull request in the decide job (CL-424)

## 0.53.2 (2026-11-04)

### Fixes and maintenance

- chore(clutch): record design-proposal first-run friction

## 0.53.1 (2026-11-03)

### Fixes and maintenance

- docs(journeys): name VISUAL_COMPARE for screenshots (CL-418)

## 0.53.0 (2026-11-03)

### Features

- feat(journeys): compare journey screenshots with baselines (CL-412)
- feat(review): review changed screenshots with an image model (CL-413)

## 0.52.1 (2026-11-03)

### Fixes and maintenance

- docs(skills): keep the owner's approval when answering findings (CL-417)

## 0.52.0 (2026-11-03)

### Features

- feat(lint): reject raw elements that the design system wraps (CL-406)

## 0.51.0 (2026-11-03)

### Features

- feat(pr): answer every review finding before merge (CL-415)

## 0.50.0 (2026-11-03)

### Features

- feat(digest): show the week's screenshot changes (CL-414)

## 0.49.1 (2026-11-03)

### Fixes and maintenance

- docs(decisions): adopt no design canvas tool for proposals (CL-411)

## 0.49.0 (2026-11-03)

### Features

- feat(skills): propose a design before building a screen (CL-410)

## 0.48.1 (2026-11-03)

### Fixes and maintenance

- docs(skills): link decision 0003 by URL in the deliver doc (CL-237)

## 0.48.0 (2026-11-03)

### Features

- feat(auto-merge): let a pure sync pass owner findings approved upstream

### Fixes and maintenance

- Auto-merge: a dispatched run names the repository for gh, so its find job no longer fails without a checkout.

## 0.47.0 (2026-11-03)

### Features

- feat(sync): name the project pages whose Clutch copy changed

## 0.46.0 (2026-11-03)

### Features

- feat(revert): keep drill reverts out of the brake and metric

### Fixes and maintenance

- fix(auto-merge): retry GitHub errors and re-decide stale PRs

## 0.45.0 (2026-11-03)

### Features

- `clutch worktree prune` removes each checkout whose PR is merged or closed, when nothing in it would be lost.

## 0.44.4 (2026-11-03)

### Fixes and maintenance

- fix(pr): read blocking and owner counts the way the gate does

## 0.44.3 (2026-11-03)

### Fixes and maintenance

- fix(test-integrity): honor an allow entry only in the change that adds it

## 0.44.2 (2026-11-03)

### Fixes and maintenance

- fix(sync): fix three breaks found by the Neighborhood sync
- fix(pr): see the owner approval and count findings from the gate

## 0.44.1 (2026-11-03)

### Fixes and maintenance

- fix(ci): judge a red main by its required checks in auto-revert

## 0.44.0 (2026-11-03)

### Features

- feat(ci): judge agent PRs by author and auto-merge reverts
- feat(ci): hold the hard core without trusting the agent
- feat(skills): run Linear issues in parallel lanes that auto-merge
- feat(skills): put Linear delivery proof in checks, not PR prose
- feat(ci): step auto-merge down when reverts pass 2%
- feat(ci): count every owner finding and review the full diff
- feat(ci): keep an owner finding until the diff removes its cause

### Fixes and maintenance

- fix(sync): make a sync land with no hand fixes
- fix(journeys): find the web app and warn when no journey ran
- fix(labels): create the revert label in every project

## 0.43.1 (2026-11-03)

### Fixes and maintenance

- fix(github): edit issue bodies through REST in grade-verdicts

## 0.43.0 (2026-11-03)

### Features

- feat(pr): mark the issue done in the PR head before auto-merge

## 0.42.0 (2026-11-03)

### Features

- feat(ci): turn each revert into a regression test in gardening

## 0.41.0 (2026-11-03)

### Features

- feat(tools): name the slowest tests and file an issue per flake

## 0.40.0 (2026-11-02)

### Features

- A project behind a new Clutch release only warns for `template.grace_days` days, and `clutch-sync.yml` opens a sync PR that auto-merges under a new bot rule. Sync now ships `packages/journeys`.

### Fixes and maintenance

- fix(pr): read owner findings and every review wording (CL-210)

## 0.39.0 (2026-11-02)

### Features

- feat(ci): merge 80% of PRs with no human (CL-209)

## 0.38.0 (2026-11-02)

### Features

- feat(ci): revert a red auto-merge and watch the revert rate (CL-207)
- feat(review): route a weakened check to the owner (CL-208)

## 0.37.0 (2026-11-02)

### Features

- feat(cli): add the friction log and clutch friction (CL-306)
- feat(ci): feed friction and expiring flakes to gardening (CL-501)
- feat(ci): add a nightly flake hunt (CL-502)

## 0.36.0 (2026-11-02)

### Features

- A daily security agent triages new vulnerability reports in private and opens one pull request with fixes (CL-108).

## 0.35.0 (2026-11-02)

### Features

- feat(cli): add the shrink-only ratchet engine (CL-302)
- feat(cli): add clutch ratchet and adopt the first ratchet (CL-302b)

## 0.34.2 (2026-11-02)

### Fixes and maintenance

- docs(review): drop a rule that a check covers

## 0.34.1 (2026-11-02)

### Fixes and maintenance

- test(db): give the drizzle-kit test a measured timeout (CL-128)

## 0.34.0 (2026-11-02)

### Features

- Journeys fail on serious accessibility violations: an axe check in `@repo/journeys`, and the `a11y_checks` capability (CL-505).

## 0.33.0 (2026-11-02)

### Features

- feat(metrics): add the weekly cross-repo doctor digest (CL-504)

## 0.32.2 (2026-11-02)

### Fixes and maintenance

- docs(decisions): allow shrink-only ratchets for adopted repos (CL-301)

## 0.32.1 (2026-11-02)

### Fixes and maintenance

- fix(sync): keep Clutch-only tests out of project syncs (CL-139)

## 0.32.0 (2026-11-01)

### Features

- feat(ci): turn auto-merge on for low-risk agent PRs (CL-405)

## 0.31.0 (2026-11-01)

### Features

- feat(tools): quarantine flaky tests with an expiry (CL-304)
- feat(ci): explain a failed CI run on its PR (CL-305)

## 0.30.0 (2026-11-01)

### Features

- feat(env): add a dev container and the Cursor cloud setup (CL-203)
- feat(agents): add the repo MCP config for agents (CL-205)

## 0.29.0 (2026-11-01)

### Features

- feat(ci): keep lockfile packages on the npm registry (CL-133)
- feat(ci): pin each required check to the Actions app (CL-134)

## 0.28.2 (2026-11-01)

### Fixes and maintenance

- docs(tracker): record the Neighborhood starting branch (CL-601)

## 0.28.1 (2026-11-01)

### Fixes and maintenance

- docs(tracker): record that clutch drives the workflow (CL-902)

## 0.28.0 (2026-11-01)

### Features

- feat(tracker): generate the tracker on main, never in a PR (CL-123)

### Fixes and maintenance

- docs(skills): ask the owner for one approval round per batch (CL-124)
- fix(pr): keep the whole stack and only the PR's commits in sync (CL-311)

## 0.27.0 (2026-10-31)

### Features

- feat(cli): add clutch worktree new and list (CL-201)
- feat(cli): add clutch worktree rm and dev --stop (CL-201b)

### Fixes and maintenance

- fix(pr): act on the checkout's head in pr sync and pr wait (CL-122)
- fix(pr): refuse a merge that waits for a code owner (CL-138)
- docs(worktree): document per-checkout isolation (CL-202)

## 0.26.2 (2026-10-31)

### Fixes and maintenance

- test(release): read the capability count (CL-127)

## 0.26.1 (2026-10-31)

### Fixes and maintenance

- ci: check only the affected scope on each PR (CL-303)

## 0.26.0 (2026-10-31)

### Features

- feat(validate): add validate --changed and clutch checks (CL-204)

## 0.25.3 (2026-10-31)

### Fixes and maintenance

- test: wait for the event instead of a fixed sleep (CL-309)

## 0.25.2 (2026-10-31)

### Fixes and maintenance

- test(cli): stop CLI tests needing tags or a fixed count (CL-310)

## 0.25.1 (2026-10-31)

### Fixes and maintenance

- docs(tracker): survey Neighborhood for upstream (CL-605)

## 0.25.0 (2026-10-31)

### Features

- feat(pr): open agent PRs as the release bot (CL-137)

## 0.24.0 (2026-10-31)

### Features

- feat(metrics): grade dry-run verdicts in one place (CL-130)

## 0.23.0 (2026-10-30)

### Features

- feat(ci): turn auto-merge on for bot PRs (CL-405)

## 0.22.0 (2026-10-30)

### Features

- feat(ci): auto-merge in steps, with a main-red guard (CL-132)

## 0.21.0 (2026-10-30)

### Features

- feat(cli): add PR size, agent branches and steps to metrics (CL-503b)

## 0.20.3 (2026-10-30)

### Fixes and maintenance

- fix(pr): fix three gaps in the pr commands (CL-121)

## 0.20.2 (2026-10-30)

### Fixes and maintenance

- fix(cli): let clutch sync finish in a fresh project (CL-131)

## 0.20.1 (2026-10-30)

### Fixes and maintenance

- ci(release): keep the bot key in a main-only environment (CL-136)

## 0.20.0 (2026-10-30)

### Features

- feat(ci): require agent review and SAST via a synced ruleset (CL-308)

## 0.19.0 (2026-10-30)

### Features

- feat(ci): label each PR with its size and warn when large (CL-401)

## 0.18.0 (2026-10-30)

### Features

- feat(ci): run Semgrep where code scanning is not available (CL-135)

## 0.17.0 (2026-10-30)

### Features

- feat(ci): label each PR with its kind and areas (CL-109)

## 0.16.0 (2026-10-30)

### Features

- feat(skills): add the babysit-pr skill (CL-111)

## 0.15.0 (2026-10-30)

### Features

- feat(ci): revert a merged PR with one label (CL-110)

## 0.14.3 (2026-10-30)

### Fixes and maintenance

- fix(verify): start no flow before its owner record (CL-107)

## 0.14.2 (2026-10-30)

### Fixes and maintenance

- test(sync): migrate the PGlite test database once (CL-903)

## 0.14.1 (2026-10-30)

### Fixes and maintenance

- ci(review): drop the unused id-token grant (CL-115)

## 0.14.0 (2026-10-30)

### Features

- feat(skills): add a command index and nudge raw gh calls (CL-120)

## 0.13.3 (2026-10-30)

### Fixes and maintenance

- docs(gardening): name the token that opens the gardening PR

## 0.13.2 (2026-10-30)

### Fixes and maintenance

- build(deps): add Renovate with a 3-day minimum release age (CL-104)

## 0.13.1 (2026-10-30)

### Fixes and maintenance

- build(validate): run validate from tools/validate.ts (CL-126)

## 0.13.0 (2026-10-30)

### Features

- feat(pr): add status, wait, failures, sync and ready commands (CL-117)

## 0.12.2 (2026-10-30)

### Fixes and maintenance

- docs(skills): add the run-lanes skill (CL-119)

## 0.12.1 (2026-10-30)

### Fixes and maintenance

- build(validate): print failing task output inline (CL-125)

## 0.12.0 (2026-10-30)

### Features

- feat(cli): add clutch issues new with safe ids (CL-118)

## 0.11.1 (2026-10-30)

### Fixes and maintenance

- fix(release): pass check-changeset on a release commit (CL-116)

## 0.11.0 (2026-10-30)

### Features

- feat(risk): re-tier risk to Brendan's rule (CL-114)

## 0.10.0 (2026-10-30)

### Features

- feat(ci): make every dry-run verdict countable (CL-112)

## 0.9.4 (2026-10-30)

### Fixes and maintenance

- docs(ci): audit CI credentials and waive oidc_ci (CL-105)

## 0.9.3 (2026-10-30)

### Fixes and maintenance

- ci(codeql): add the CodeQL workflow (CL-102)

## 0.9.2 (2026-10-30)

### Fixes and maintenance

- ci(workflows): admit only same-repo runs to auto-merge (CL-113)

## 0.9.1 (2026-10-30)

### Fixes and maintenance

- ci(workflows): lint workflows with actionlint and zizmor (CL-103b)

## 0.9.0 (2026-10-30)

### Features

- feat(ci): add the low-risk auto-merge workflow in dry-run mode (CL-404)

## 0.8.0 (2026-10-30)

### Features

- feat(cli): add risk tiers by path (CL-403)

## 0.7.0 (2026-10-30)

### Features

- feat(cli): add clutch metrics for factory observability (CL-503)

### Fixes and maintenance

- ci(workflows): pin every action to a commit SHA (CL-103)

## 0.6.8 (2026-10-30)

### Fixes and maintenance

- ci: run actions on Node 24 and pin ubuntu-26.04 (CL-042)

## 0.6.7 (2026-10-30)

### Fixes and maintenance

- ci(gardening): let gardening PRs pass the gates (CL-041)

## 0.6.6 (2026-10-30)

### Fixes and maintenance

- chore(trust): record the main ruleset and adopt protection (CL-106)

## 0.6.5 (2026-10-30)

### Fixes and maintenance

- docs(tracker): re-sequence the plan around delegated merge (CL-040)

## 0.6.4 (2026-10-30)

### Fixes and maintenance

- fix(doctor): prove review and gardening agents can run (CL-038)

## 0.6.3 (2026-10-30)

### Fixes and maintenance

- fix(tracker): close the gaps the P0 audit found (CL-036)

## 0.6.2 (2026-10-30)

### Fixes and maintenance

- ci(release): push releases with a GitHub App token (CL-039)

## 0.6.1 (2026-10-30)

### Fixes and maintenance

- ci(review): run agent workflows on the cheapest model (CL-037)

## 0.6.0 (2026-10-30)

### Features

- feat(security): scan secrets with gitleaks, add SECURITY.md (CL-101)

## 0.5.2 (2026-10-30)

### Fixes and maintenance

- docs(tracker): refresh every plan against the current repository

## 0.5.1 (2026-10-30)

### Fixes and maintenance

- docs(tests): review every test file (CL-029)

## 0.5.0 (2026-10-30)

### Features

- feat(cli): run sync, init and doctor from the release binary (CL-028b)

## 0.4.0 (2026-10-30)

### Features

- feat(cli): follow the latest Clutch release, not a pin (CL-028)

## 0.3.0 (2026-10-30)

### Features

- feat(mise): install the clutch binary from the latest release (CL-025b)

## 0.2.0 (2026-10-30)

### Features

- feat(cli): ship clutch as a release binary for the tracker (CL-025)

## 0.1.0 (2026-10-30)

### Features

- feat(release): add changesets and the changeset check (CL-032)
- feat(release): release on each merge and start projects fresh (CL-032b)

### Fixes and maintenance

- fix(release): install without git hooks in the release job
