# Checks

Run every command from the repository root through [Nx](./nx.md).

## Validate

```sh
mise exec -- bun run validate
```

Run it before you say a change is done. CI runs it on each push to `main`, and
`validate --changed` on each PR, where it is the one required check. See [CI](#ci).
Nx caches results, so a second run with no changes takes seconds. A failure
names its target and prints that task's full output. A passing or cached task
prints one line.

[`tools/validate.ts`](../../../tools/validate.ts) holds the target list and
runs Nx for `validate`, `check` (`--quick`) and `validate --changed`, which the pre-push hook runs. It passes
`--outputStyle=static-failures-only`. Without it, Nx 23 picks the `summary`
style when an AI agent runs it. That style prints only the path of each failing
task's log under `~/.nx`. Clutch syncs `tools/`, so a project gets a change to
the list or the flags without a decision on its `package.json` scripts.

| List              | In                  | A failure                                                                    |
| ----------------- | ------------------- | ---------------------------------------------------------------------------- |
| `validateTargets` | `tools/validate.ts` | Blocks. `checks` is one of these targets                                     |
| `dependsOn`       | `checks` target     | Blocks                                                                       |
| `observedTargets` | `tools/validate.ts` | Prints a warning and blocks nothing. See [observed checks](#observed-checks) |

### Only what changed

```sh
mise exec -- bun run validate --changed
mise exec -- bun run clutch checks --changed --base origin/main
```

`validate --changed` checks only what the change affects. It is fast enough
to run while you work. `validate` stays the gate before you say "done".

- The base comes from [`tools/check-base.ts`](../../../tools/check-base.ts):
  `CHECK_BASE` when it is set, or else the merge base with `origin/HEAD` or
  `origin/main`. The pre-push hook and the base checks use the same helper.
- The change is every file that differs from the base: commits, edits and
  untracked files.
- A docs-only change runs the root `checks`. Any other change runs the
  validate targets of the affected Nx projects, then the root `checks`, which
  read the whole tree.
- With no base, such as an all-zero `CHECK_BASE`, everything runs.
- It prints its time and warns above the budget in `changedBudgetSeconds`.
- `clutch checks --changed` runs the same mode from the release binary, through
  the project's `tools/validate.ts`.

## Git hooks

`bun install` runs the root `prepare` script,
[`tools/hooks/install.ts`](../../../tools/hooks/install.ts). It points Git at
the hooks in `.githooks/`. Each hook runs through `mise`, so it uses the pinned
Bun and Node.

| Hook         | Runs                                                                                                                                                                   | Skips when                                                                              |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `pre-commit` | On staged files: `gitleaks` for secrets, `oxlint --fix` and `stylelint --fix`, then `oxfmt`. Then `bun install --frozen-lockfile` and the typecheck of the staged tree | The install check and typecheck skip a docs-only commit                                 |
| `commit-msg` | [`tools/hooks/commit-msg.ts`](../../../tools/hooks/commit-msg.ts) on the message: a Conventional Commits header, `type(scope)!: subject`, of 72 characters or fewer    | Git's own merge, revert, fixup and squash messages                                      |
| `pre-push`   | `validate --changed` against the pushed base, with `CI=1` so the Nx cache matches `validate`. Journeys run at `pr open` and on `main`, not here                        | A docs-only push runs only the root checks. Nothing runs when the push deletes a branch |

[`tools/hooks/paths.mjs`](../../../tools/hooks/paths.mjs) defines docs-only:
Markdown anywhere, any file under `docs/`, or a license text. A pushed branch is
compared with the remote tip. A new branch, or a push of several branches, is
compared with its merge base on `origin/HEAD`.

Lint-staged hides unstaged changes while the pre-commit commands run. The
typecheck reads the staged tree, and the formatter changes only staged content.
Lint fixes run before formatting, because a lint fix can leave code unformatted.

Never skip a hook with `--no-verify`. When `pre-commit` or `pre-push` fails,
fix what it found. When a hook is wrong, fix the hook in its own change.

Local sessions run the Git hooks when committing and pushing. GitHub Actions
runs `ci.yml` and `sast.yml`. Local CI runs, through act, the jobs that the Sprig promoter asks to rerun, and
posts commit statuses. T3 scheduled
tasks own maintenance; `pr merge` owns release and deploy.

## Checks

Each repository check is a standalone script in `tools/check-*.ts`, with a
target on the root project. [`tools/docs-checks.test.ts`](../../../tools/docs-checks.test.ts)
tests the docs checks. [`tools/repo-checks.test.ts`](../../../tools/repo-checks.test.ts)
tests the workflow and dependency checks.

A check stays only when it stops a mistake that an agent makes for real. The
pull request of a new check target names the check that it replaces, or it
says why none can go. No check covers these two rules, so review keeps them.
See [decision record 0006](../decisions/0006-no-cap-on-the-blocking-checks.md).
A new check also starts as an [observed check](#observed-checks).

| Target                       | Rejects                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lint`                       | Oxlint rules, including the [import boundaries](../import-boundaries.md), and the [CSS lint](./lint-rules.md#css)                                                                                                                                                                                                                                                                                                                             |
| `lint-policy-test`           | A change to the import policy that breaks its fixtures                                                                                                                                                                                                                                                                                                                                                                                        |
| `format-check`               | Oxfmt differences                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `check-docs-file-refs`       | A missing file reference or a relative directory link that does not resolve to a directory                                                                                                                                                                                                                                                                                                                                                    |
| `check-managed-links`        | A managed Markdown link, or a `docs/` path in a workflow, that a project does not get, or that names a capability page by path. Clutch only: a project has no `clutch.files.yaml`, so it skips the check. See [installation](../../../apps/cli/README.md#install)                                                                                                                                                                             |
| `check-suppressions`         | A lint or type suppression comment, such as `oxlint-disable` or `@ts-expect-error`. See [lint rules](./lint-rules.md#how-a-rule-is-chosen)                                                                                                                                                                                                                                                                                                    |
| `check-docs-claims`          | An unsupported enforcement claim in contributor docs, or a missing enforcer explicitly named in a skill or agent instruction                                                                                                                                                                                                                                                                                                                  |
| `check-agent-hooks`          | Claude Code and Codex configs that run different hooks, a hook script that no config calls, or a stale `.github/CODEOWNERS`. It must match the one-way-door tier of `.clutch/risk.yaml`. `bun tools/codeowners.ts --write` regenerates it. See [agent hooks](../harness-engineering.md#agent-hooks)                                                                                                                                           |
| `check-contract`             | A `contract.json` that does not match the contracts. A package with two contracts, or with one that is not named after it. A declared part that the contract of its package does not list. An app whose `packages` list lacks one. A one-way change from the base branch that `breaks` does not name. See [contract](../architecture/contract.md)                                                                                             |
| `check-structure`            | A package folder that is not a section, a loose file in a package, or a feature without `gate.ts` or with other folders. A package may hold `AGENTS.md` and its `CLAUDE.md` include. `check-primitives` checks the primitive of each project. It also checks the guidance: `tools/guidance-structure.ts`.                                                                                                                                     |
| `check-vendor-leaks`         | A vendor type in the built declarations of a public section. It runs after `typecheck`                                                                                                                                                                                                                                                                                                                                                        |
| `check-bundle`               | A client app's first screen loads more modules before first paint than `bundle.max_modules` in `clutch.yaml` permits. Or it loads a removed UI stack module. It runs the `build:web` script of each client app                                                                                                                                                                                                                                |
| `check-decisions`            | Duplicate decision numbers, or an index that does not match. A project with no decisions folder passes                                                                                                                                                                                                                                                                                                                                        |
| `check-deploy`               | A project past kickoff with a shippable app and no `deploy:` in `clutch.yaml`.                                                                                                                                                                                                                                                                                                                                                                |
| `check-proposals`            | A design proposal with a bad status, too few or too many directions, or prototype code left after the build shipped. A proposed or adopted record also needs the Choose and Foundations review sections of the [record](../../../.agents/skills/design-proposal/references/record.md). A project with no proposals passes                                                                                                                     |
| `check-file-size`            | An `AGENTS.md` file over 20 lines at any depth, `DESIGN.md` over 99, a `docs/design/` topic page over 149, or a source file over its limit. See [file size](#file-size)                                                                                                                                                                                                                                                                       |
| `knip`                       | An unused file, export or dependency. See [dead code](#dead-code)                                                                                                                                                                                                                                                                                                                                                                             |
| `check-kickoff-slots`        | A kickoff slot left in a doc after `KICKOFF.md` is deleted                                                                                                                                                                                                                                                                                                                                                                                    |
| `check-primitives`           | A broken [registry](../architecture/primitives.yaml) entry, or an Nx project with no primitive. An invariant with no `journey`, or a journey whose file is missing. The count of `journey: not-written` invariants exceeds the `invariants-without-journey` ratchet. A project with no registry passes.                                                                                                                                       |
| `check-workflows`            | A step or job reference that names nothing, a missing `permissions` block, `pull_request_target`, an unpinned `uses:`                                                                                                                                                                                                                                                                                                                         |
| `check-workflow-lint`        | actionlint errors, shellcheck findings in `run:` scripts, and zizmor findings of medium severity or higher                                                                                                                                                                                                                                                                                                                                    |
| `check-flaky-tests`          | A quarantined test that is expired or ends more than 30 days after `since`. One that moves a `since` of the base branch, is missing from its file, is tied to a done issue, or is in `removed`. A removed test that is still in its file, or that has no reason, a missing issue or a future date                                                                                                                                             |
| `check-user-docs`            | A user page whose frontmatter breaks the table in [user docs](../../users/README.md)                                                                                                                                                                                                                                                                                                                                                          |
| `check-scope`                | A new screen with no stated `hand_test`, or a new feature after kickoff with no `goal:` from project intent. A new target in a blocking list that the base did not observe. See [observed checks](#observed-checks)                                                                                                                                                                                                                           |
| `check-migrations`           | A change, rename or deletion of a migration that reached `main`. See [migrations](./migrations.md)                                                                                                                                                                                                                                                                                                                                            |
| `check-guardrail-coverage`   | A file that a check, a lint plugin or a hook reads, with no pattern in `tools/guardrail-files.json`. See [guardrail files](../harness-engineering.md#guardrail-files)                                                                                                                                                                                                                                                                         |
| `check-transaction-safe`     | A service that marks itself transaction-safe when `primitives.yaml` does not list it. See [server](../architecture/server.md#services-in-a-server-change)                                                                                                                                                                                                                                                                                     |
| `check-journeys`             | A shipped feature with no journey for its platform, a journey header with missing lines, or an unregistered journey. See [journeys](./verification.md#journeys)                                                                                                                                                                                                                                                                               |
| `check-clutch`               | A capability that `clutch.yaml` adopts but the repository lacks, a core gap with no waiver, an expired waiver, or a capability below `.clutch/doctor-baseline.json`. Run `bun run clutch doctor` to see why                                                                                                                                                                                                                                   |
| `check-ratchets`             | A count in `.clutch/ratchets.json` that went up, or that went down while the baseline did not. Run `bun run clutch ratchet check`, then fix the new violation or run `bun run clutch ratchet update`. A project with no ratchets file passes                                                                                                                                                                                                  |
| `check-design-system`        | Web and native parity of `packages/design-system/ui/`. A module with no metadata, or a meta that breaks the `ComponentMeta` shape. A design doc that names a missing component, or an inventory that leaves out a module of `ui/web/`. A raw value in a web-only `*.stylex.ts` file. A stale design index, and a design finding beyond its [baseline](#design-baseline). See [design system](#design-system)                                  |
| `check-design-tokens`        | A generated token file that theme.css would generate differently, among them `theme-roles.json`, and a shared style file that breaks the token rules. See [Styling](../architecture/styling.md#theme-roles)                                                                                                                                                                                                                                   |
| `check-ticket-ids`           | A comment or string in the source of `apps/`, `packages/` or `features/` that names a ticket, such as `CL-920`, by the `tickets.prefix` of `clutch.yaml`. It skips `apps/cli`, whose issue ids are `CL-NNN` by design. The tracker, the changelog, the docs and the changesets may name tickets. [Observed](#observed-checks)                                                                                                                 |
| `check-copy`                 | Filler or an internal word in product copy, such as "click here" or a bare "Something went wrong". It fails a string under an error key, such as `error` or `loadError`, when no sentence starts with a step from `error_copy.next_actions`. It reads strings, templates and JSX text. `tools/copy-rules.yaml` and `.clutch/copy-rules.yaml` name the phrases and the product UI source. Each rule prints its reason and what to use instead. |
| `check-proofs`               | An entry of `LemmaScript-files.txt` that is not a `*.machine.ts` file, is listed twice, is missing, or has no `.dfy` and `.dfy.gen` beside it. A workflow machine under `factory/workflows/` or `packages/` with no list. A project with neither passes, and CI then installs no Dafny. See [decision 0011](../decisions/0011-verified-workflows-with-lemmascript.md). [Observed](#observed-checks)                                           |
| `check-clutch-issues`        | A bad issue file in `.clutch/issues/`. The release regenerates `.clutch/TRACKER.md` on `main`, so a PR needs no fresh tracker. A project with no issue folder passes                                                                                                                                                                                                                                                                          |
| `check-factory`              | A factory tree file with an unknown key, a bad value or an empty prompt. Also a runner, an agent or a model name with no file. A `factory.root` that names a missing folder fails. A project with no tree at `factory/` passes. Also a "Ready for the factory" section in `.clutch/README.md` that disagrees with `factory.intake`. See [factory tree](../architecture/factory-tree.md)                                                       |
| `check-changeset`            | A change outside `.clutch/` with no changeset in `.changeset/`. A release range that only consumes changesets needs none. See [releases](./releases.md). Run `bun run pr open`, which writes one                                                                                                                                                                                                                                              |
| `check-db`                   | A badly named, duplicate, empty or invalid SQL migration in `repo/migrations/`. See [migrations](./migrations.md#numbered-sql-migrations)                                                                                                                                                                                                                                                                                                     |
| `check-lockfile`             | A `bun.lock` that does not match the manifests                                                                                                                                                                                                                                                                                                                                                                                                |
| `check-dependency-overrides` | An override without a documented reason, a stale reason, or a repeated JSON key                                                                                                                                                                                                                                                                                                                                                               |
| `audit-prod`                 | A moderate or worse advisory in a production dependency                                                                                                                                                                                                                                                                                                                                                                                       |

Add a check as `tools/check-<name>.ts`. Export a `check<Name>(root)` function
that returns its findings, so a test can call it on a temporary repository. A
new check starts on the finding type. See [findings](#findings). Add
a test, a root target in `package.json`, the target in `observedTargets`, and a
row here. A later pull request moves the target to the `dependsOn` list of the
root `checks` target. See [observed checks](#observed-checks).

A failure message names the file, the problem and the fix. Print the fix hint
and a link to the page that owns the rule above the list of problems. See
[harness engineering](../harness-engineering.md#make-failures-teach-the-fix).

`check-workflows` reads each workflow with `Bun.YAML`. GitHub turns a
`steps.<id>` or `needs.<id>` reference to a missing step or job into an empty
string, and the run continues. See [CI](#ci) for the other three rules.

[Dependencies](./dependencies.md) explains `check-dependency-overrides` and
`audit-prod`. `audit-prod` needs network access.

### Observed checks

`check-sentences`, `check-terms` and `check-docs-temporal` report prose findings
without blocking delivery. See [decision 0009](../decisions/0009-observe-prose-checks.md).
They check sentence length, rejected terms and changelog phrases in durable docs.

A new check starts in `observedTargets` in
[`tools/validate.ts`](../../../tools/validate.ts). `validate` and
`validate --changed` run each observed check after the blocking targets. The
pre-push hook, `check` and `validate --json` do not run them.

`validate` prints the line `Observed checks (they never block):` before the
observed checks. After them, it prints the result of the blocking checks and
the exit code. When an observed check exits with an error, `validate` prints
one warning with its target name and the reason. A crash, a signal and the time
limit print a warning too. The time limit is 5 minutes for each check. In CI,
the warning is an annotation on the run. An observed check never changes the
exit code of `validate`.

A pull request that moves a blocking check back to `observedTargets` makes
that check weaker. `check-scope` does not stop it. Pre-CI review flags it for
the owner, as for each weaker check. The
[escape hatch table](../harness-engineering.md#guardrail-files) lists the
observed list.

A later pull request moves the check to the `dependsOn` list of `checks`. That
pull request says what the check reported while it was observed. It says that
each report was a real problem, or what changed in the check. To get the
reports, run the check on `main`:

```sh
mise exec -- bun tools/<name>.ts
```

Then read the job log on GitHub Actions, or, for a rerun on local CI, under
`~/.local/state/local-ci/logs/<owner>__<repo>/<commit>/validate.log`.

`check-scope` holds this rule on a pull request. It fails when the pull request
adds a target to a blocking list, and the base has that target in no list. Only
a true rename passes: the pull request removes a blocking target, and the new
target runs the same command. A split, a replacement and a new check all start
in `observedTargets`. When `check-scope` cannot read a blocking list at the
head, it fails. With no base, it skips this rule.

### Design system

`check-design-system` checks what needs the whole design system. It reads the
folders that hold the system from the Components section of DESIGN.md:

```md
## Components

- Folders: `packages/design-system/ui/web`, `packages/design-system/ui/native`
- Outside the system: `ix-*`
```

Without the section it reads `packages/design-system/ui/web` and `native/`. A
module outside the system stays in the repository, but agents do not compose
from it, so it needs no metadata. A pattern matches a module name or a path.

It writes `.clutch/design-system.json`, the index that the
[design lint](./lint-rules.md#design-system-components) reads. Run
`bun tools/check-design-system.ts` after changing a component or a meta. The
after-edit hook runs it with `--hook` for an edited design file, which checks
only that file and refreshes the index.

A doc names a component four ways: by its import path, or as a call
(`Stack(h, …)`) or element (`<Stack />`). The third is the backticked name
that starts a table cell, such as a chooser row. The fourth is a list of
backticked names that holds a real component. Mark a name that is still to
come with `(planned)` right after it. [The inventory](../../design/inventory.md)
lists every module of `packages/design-system/ui/web/` and no other name, and
its count of `block-*` modules matches the folder.

A meta that does not read as data fails at once, and so does a stale index in
CI. The baseline holds every other finding.

### Design baseline

`.clutch/design-baseline.json` holds the old findings of the design lint
(`repo-components/*`, `repo-classes/*`), of the common UI mistakes
(`repo-ui/*`) and of `check-design-system`. It keys
each one by file, rule and the source text of the finding, with a count. It
never keys by line, so an edit above an old finding keeps its entry, and one
more copy of the same text still fails.

- A local run lowers each count to what is left. Commit the smaller file with
  the fix.
- In CI the check fails on a new finding of its own. It also fails on an entry
  above what is left, so a fix cannot leave its entry behind. The lint fails on
  a new lint finding.
- `--write-baseline` records every finding at once. Run it when a project
  adopts the checks. The file is a guardrail; never raise an existing count.
- `REPO_LINT_ALL=1` turns the baseline off for the lint, as the check runs it.

### Findings

A finding is one problem that a check found, as data. The type and its text
printer are in [`tools/findings.ts`](../../../tools/findings.ts). A finding has
these fields:

- `id`: the kind of problem, as `<check>/<problem>` in kebab case, such as
  `check-file-size/over-limit`. Rewording the message keeps the id. The test of
  the check pins each id.
- `file`: the file with the problem, relative to the repository root.
- `line`: the line, when the problem has one. A problem with the whole file
  leaves it out.
- `problem` and `fix`: the problem, and how to fix it. An empty `fix` means
  that the problem already says it, as a message from another tool does.

`formatFinding` prints the text form: the file, the problem and the fix. A
check prints that text, so its text output still follows the rule above.

```sh
mise exec -- bun run validate --json
```

`validate --json` runs every validate target and prints one JSON document on
standard output. Nx prints its log to standard error. The document holds
`exitCode`, `checks` (each check that reported findings), `missing` and
`findings`. Nx runs each check in a process of its own. So each check that
uses findings writes them to `tmp/check-findings/<check>.json` on each run,
also when it finds nothing. `validate --json` deletes that folder first, and
reads it at the end. Each check that writes findings has `cache: false`. A
cached check must list its findings file in the `outputs` of its target, so a
cache hit restores the file.

`missing` names each check that uses findings and wrote no file, or a file
that does not parse. Such a check stopped before the end, so it did not find
nothing. Read its text output on standard error.

`check-file-size` and `check-contract` use findings. `findingChecks` in
`tools/findings.ts` lists them, and a check that moves joins the list. The
other checks print text only, until they move.

## File size

A source or test file has at most 400 lines.
[`tools/file-size-budgets.json`](../../../tools/file-size-budgets.json) sets the
limit and lists the files that may pass it. The check skips files that Git
ignores, such as build output.

A deep module can be the right design: a small interface over a lot of logic,
where a split would only pass state between files. Such a file gets an entry
with a line budget and the reason it stays deep. Raise the budget in the same
change that grows the file, and update the reason when it changes. A review
reads the reason. `check-file-size` rejects:

- A file over the limit with no entry
- A file over its budget
- An entry with no reason
- An entry for a file that is within the limit, or for a file that does not exist

Never make code denser to fit a budget: no lists folded into a regex, no
helpers squeezed onto one line. Readable code with a raised budget is better
than dense code under the old one.

When a file outgrows its design, split it. A split keeps every test: the test
count is the same before and after.

The design docs have fixed budgets with no entries. An agent reads `DESIGN.md`
before each UI change, so it stays under 100 lines. Each topic page in
`docs/design/` stays under 150, so the agent reads only the page for the
component it picks. A proposal record in `docs/design/proposals/` is not a
topic page.

## Dead code

`knip` reports unused files, exports and dependencies. It finds entry points
from the `package.json` scripts and the Nx targets.
[`knip.jsonc`](../../../knip.jsonc) adds the entries that it cannot find, such
as test files. Each added entry has a comment with its reason. A leftover is
deleted, not listed. See
[delete what is off the common path](../../principles/delete-off-the-common-path.md).

When a tool calls a file in a way that knip cannot see, run it through a
`package.json` script. The Git hooks do this: they call `hooks:pre-commit` and
`hooks:pre-push`.

## Test time budget

Each test target runs through
[`tools/test-budget.ts`](../../../tools/test-budget.ts). A passing suite that exceeds its time budget warns and exits successfully.
In CI, it also emits a warning annotation. Test failures still fail. A slow suite slows every
push, and it is often the first sign of a test that reaches the network or
builds too much setup.

When a run exceeds the budget, the output lists the 10 slowest test files and the 10
slowest tests, with their times. Make those faster. Never delete or skip a test
to fit the budget. Raise a budget only in a reviewed change that says why. The
budget is the first argument of the target's command in `package.json`.

## Test runtime

[`tools/testing/bun-pin.ts`](../../../tools/testing/bun-pin.ts) is the first
test preload. A `bun test` run on any Bun but the one `mise.toml` pins fails
before a test runs, and names the Bun that ran. Another Bun brings another
JavaScript engine. The optimizing JIT of Bun 1.4.2 miscompiles the CSS tokenizer
in the StyleX transform once it is hot. A whole `bun test apps/web` run then
failed with "Invalid media query syntax", while each file passed alone. Run tests
through mise: `mise exec -- bun test <path>`.

## Test output

[`tools/testing/console-guard.ts`](../../../tools/testing/console-guard.ts) is
a test preload. `bunfig.toml` loads it for every `bun test` run. An unexpected
`console.error` or `console.warn` fails the test that logs it. The failure
prints the exact message.

When a test expects a message, allow that exact message in the test:

```ts
import { allowConsole } from '@tools/testing/console-guard';

test('a retry warns once', async () => {
  allowConsole('warn', 'sync: retry 2 of 3');
  await syncWithOneFailure();
});
```

The message is the logged arguments as `console` formats them. An Error shows
as `Name: message`, with no stack. `tools/testing/console-guard.ts` also fails
a test that allows a message and does not log it. Never replace `console.error` or `console.warn` with a
mock to hide output. A blanket mock hides the next regression too.

## Time is reported, and a count blocks

This rule is for the time that a check or a CI run takes on a runner. A check
that blocks a change uses a count where it can. `check-bundle` counts the
modules before the first paint, and `check-file-size` counts the lines in a
file. A count gives the same answer on each machine, so it cannot fail a good
change by chance. The time of a run changes with the load on the runner. So
that time is reported, and it does not block. Do not add a check that blocks
on the time of a run. No check covers this rule, so review keeps it.

A performance budget of the product is another case. It measures the app, and
it follows [performance budgets](#performance-budgets).

- `validate --changed` prints its time and warns above `changedBudgetSeconds`
  in `tools/validate.ts`. The warning never fails the run.
- `clutch metrics` reports the time of the agent loop in CI. It prints the
  median time of the `validate` step and of the whole CI run, for PRs and for
  pushes to main. It compares each median with the period before, which has the
  same length, and marks a rise of more than 20%. The Watch row names each rise.
  `--json` puts the same numbers under `loop`.

A failed or cancelled run stops early, so only passed runs count. The run time
uses each passed run. The step time costs one request for each run. So it reads
up to 40 passed runs of each kind in each period, spread evenly over the period.

The test time budget in `tools/test-budget.ts` is the one older check that
blocks on time. It fails a suite above 60 seconds, a ceiling for a suite that
hangs or grows out of hand.

## Performance budgets

A performance check compares a measurement with a committed budget:

1. Keep the budget in a JSON file next to the check, such as
   `tools/<name>-budget.json`. A budget change is a reviewed diff.
2. Take three samples and compare the best one with the budget. The best sample
   drops runner noise. A real regression slows every sample.
3. Set the budget above the steady reading and below the level that hurts users.
4. When a change buys headroom, lower the budget in the same PR.
5. When growth is intentional, raise the budget in the same PR and give the
   reason in the PR description.

Run the check after the parallel targets, so other work does not inflate the
samples.

`check-bundle` is the budget for the first screen of each client app. A module
count does not vary between runs, so it takes one sample. See
[client performance](../architecture/client-performance.md).

<!-- kickoff: The performance budgets of the project: what each one measures (startup time, bundle bytes, query count), the budget file, the check target and the user cost it protects. Delete this slot when the project has no budget. -->

## Tools

- Typechecks use `tsrs`. Keep `typescript` only for tools that need its
  JavaScript compiler API.
- Lint uses Oxlint for code and Stylelint for CSS. Formatting uses Oxfmt.
- The lint rules and how each one is chosen are on
  [lint rules](./lint-rules.md).

```sh
mise exec -- bun run format   # write formatting
```

## CI

A PR runs the `validate` job on GitHub Actions.
On a PR, `validate` runs `bun run validate --changed` against the PR's target
branch, so it checks only what the PR affects. See
[only what changed](#only-what-changed). A PR whose base is all zeros runs the
full `validate`. A branch head that no pull request event checked, such as a
PR opened while Actions was off, runs the full `validate` with
`gh workflow run ci.yml --ref <branch>`. `validate` is the one required check of the `main` ruleset.
See [delivery](../delivery.md#checks).

Each push to `main` runs the full `validate` and four checks that run only
after the merge. `journeys` runs every web journey in Chromium. See
[`.github/workflows/ci.yml`](../../../.github/workflows/ci.yml) and
[journeys](./verification.md#where-journeys-run). `sast` scans with Semgrep or
CodeQL. `secrets` and `commits` repeat checks that a local hook also runs,
because `--no-verify` or another machine skips the hook. `secrets` scans the
commits with gitleaks. `commits` checks each commit message of the push with
the `commit-msg` rule in [Git hooks](#git-hooks). `sprig.main_checks` in
`clutch.yaml` names these checks, and the Sprig promoter reverts the change
that turns one red. See [Sprig](../operations/sprig.md).

`clutch risk` gives each PR a tier, `low`, `medium`, `high` or
`one-way-door`, from the paths it touches, with the rules in
`.clutch/risk.yaml`. The merge judge reads that tier. No job writes it to the
PR as a `risk/` label. See [risk](../../../apps/cli/README.md#risk). The
`one-way-door` tier holds only what cannot be paid back. That is credentials,
auth until its journeys exist, and a migration that can lose data. It is also a
workflow line that gives a grant, and the `owner:` line of `clutch.yaml`. It also holds two lists that each
project fills: its billing code, and its infra, deploy and secrets paths. The
merge judge holds a major change and a contract break for the owner too. See
[decision record 0005](../decisions/0005-the-owner-signs-off-what-cannot-be-paid-back.md).

`clutch labels` prints the labels of a PR. It gives `kind/<type>` from the
title, and `area/<part>` for each workspace package or top folder the PR
touches. It gives `size/S` to `size/XL` by the changed lines. Above `pr_size.warn` in
`clutch.yaml` it warns. No job applies these labels on each PR, and no line-count cap fails a PR. See
[labels](../agent-review.md#labels).

<!-- kickoff: The globs of the project's payment and billing code, as the paths of the billing rule in .clutch/risk.yaml. Leave the list empty when the product bills nothing. -->

<!-- kickoff: The globs of the project's deploy config, infrastructure code and secret handling, as the paths of the infra, deploy and secrets rule in .clutch/risk.yaml. Leave the list empty when the project has none. -->

The [auto-merge judge](../../../.agents/skills/deliver/references/pull-requests.md#auto-merge)
runs only inside `bun run pr merge <number>`, in the session that built the
PR. No workflow and no schedule runs it, so nothing merges while no session
drives a PR. It judges a pull request of this repository, never a fork's, and
says that a person's PR is not judged. An agent's PR is on a branch that
starts with the project's `pr.branchPrefix` in `clutch.yaml`, such as
`shop/shop-NNN-<slug>`. Without one, the prefix is
`<project>/<tickets.prefix>-`, or `<project>/cl-` with no ticket prefix, else
`clutch/cl-`. A scheduled pass's PR is on a `security/YYYY-MM-DD` or
`gardening/YYYY-MM-DD` branch. A bot's PR is on a `renovate/`, `gardening/` or
`revert/` branch. A `gardening/YYYY-MM-DD` PR that the local CI login opened
still meets the bot rule. It acts on `automerge.mode` and `automerge.step` in
the default branch's `clutch.yaml`, and merges as the session's `gh` user.

- Each job names its runner image, `ubuntu-24.04`, not `ubuntu-latest`. A
  new image then arrives in a reviewed PR, not on GitHub's schedule. It is a
  GitHub-hosted label, since GitHub Actions runs the jobs.
- Each action runs on the Node.js 24 runtime. GitHub ends Node.js 20 for
  actions, and no action offers Node.js 26 yet.
- Each `uses:` pins a full commit SHA, with the release tag in a comment, such
  as `actions/checkout@<sha> # v7.0.1`. A tag or branch can move to other code
  after review. A reusable workflow from another repository, such as an external
  check workflow, pins a SHA too. Only a local `./` path needs no pin.
  `check-workflows` rejects any other `uses:`, and its message names the
  `gh api` command that prints the SHA.
- `check-workflow-lint` runs actionlint and zizmor, at the versions in
  `mise.toml`. The first finds broken expressions and shell mistakes. The
  second finds unsafe patterns. Examples are an expression inside a `run:`
  script, a checkout that keeps its token, and an app token with every
  permission of the app. Pass an expression to a script through `env:`. Fix a
  finding, or narrow a permission. Do not add an ignore without the owner's
  approval. [`.github/actionlint.yaml`](../../../.github/actionlint.yaml)
  names the runner images that actionlint does not know yet.
- Each workflow sets a top-level `permissions` block. Start from
  `contents: read`, and grant more only in the job that needs it.
- A PR from a fork never gets a token that writes, such as a cache write token
  or a deploy token. GitHub withholds secrets from fork `pull_request` runs. Do
  not use `pull_request_target` to pass one. `check-workflows` rejects that
  trigger.
- A shared cache takes writes only from runs of people who can push to the
  repository. A fork PR job reads the cache at most.
- CI and the `validate` script both set `CI=1`. Nx test hashes include `CI`, so
  an agent run of `validate` and a CI run share cache keys. See
  [Nx](./nx.md#cache-keys).

<!-- kickoff: Each CI step that the project adds: native journeys, migration dry runs, preview deploys, the one-way-door label check. -->

## CI failure explainer

The session that owns a pull request explains its own red checks. In each
[babysit](../../../.agents/skills/babysit-pr/SKILL.md) round,
`bun run pr failures <number>` prints the failed step of each failed job, and
the output of each failed Nx task. The session reads it, classifies the
failure and fixes it on the branch. No workflow waits for CI to comment later.

A red default branch after a merge belongs to the session that merged.
`pr merge` prints local CI's status of `main` after the merge. When `main`
turns red, the session reverts with `bun run pr revert <number>` or fixes
forward. See [rollback](../operations/rollback.md#auto-revert).
