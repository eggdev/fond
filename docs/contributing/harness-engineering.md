# Harness engineering

This repository uses an agent-first workflow. This guide explains how to turn
each change into a durable improvement.

## Core mindset

- Humans steer outcomes. Agents do the implementation.
- Human attention is the scarce resource. Spend it on decisions, not on
  reviews that a check can do.
- Repository-local knowledge is the source of truth. If knowledge is only in a
  chat thread or a memory, assume it will be lost.
- A lint rule, type or check outranks a should-list.

## The loop

Run this loop for features, fixes and refactors:

1. Extract the delivery brief and acceptance criteria from the request.
2. Implement, exercise the changed behavior and review the result.
3. Fix confirmed defects, recheck their behavior and run
   `mise exec -- bun run validate`.
4. Continue through the authorized destination and verify that it succeeded.
5. Capture learning and promote repeated guidance into mechanical enforcement.

Follow [delivery](./delivery.md) for task ownership, skill selection, evidence
and resuming work. See [checks](./setup/checks.md) for the required suites.

## Promote learning into enforcement

When a mistake repeats, encode it in the strongest cheap guardrail that works.

1. **Lint, types or checks** when the violation is local and cheap to reject.
   Put the why in the checker message.
2. **Tests** when the failure is behavioral and a checker would guess.
3. **Scripts** when the workflow has many steps and a command can own it.
4. **Docs** describe how the system works and point at the check or test.
   Prose-only rules come last, and only when a cheap checker is not possible.

Add a static rule only when a reviewer can see the violation in the file
without reasoning about later readers, early returns or other functions. If
catching it needs that kind of reasoning, skip the rule and describe the
failure mode.

If reviewers repeat the same comment twice, encode it.

A new check starts as an observed check. It prints a warning and blocks
nothing, so its false positives show first. A later pull request makes it
block. See [observed checks](./setup/checks.md#observed-checks).

## Make failures teach the fix

A failure message is the first doc an agent reads. Each check, lint rule and
test helper prints:

- The file and line, or the name of the thing that is wrong.
- The fix, as an action: "Add `id: build` to the step", not "invalid reference".
- A link to the page that owns the rule, for the why.

A message that names only the problem costs a round trip to find the fix. See
[checks](./setup/checks.md#checks).

## Agent hooks

Claude Code and Codex run the same hook scripts while an agent works. The
scripts are in `.agents/hooks/`, and their logic is in `tools/agent-hooks/`.
`.claude/settings.json` and `.codex/hooks.json` call them.

| Hook                | Runs                                                   | Does                                                                                                                                                                                                                                                                                               |
| ------------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `guard-guardrails`  | Before an edit                                         | Asks a person before an edit to a guardrail file                                                                                                                                                                                                                                                   |
| `guard-dev-servers` | Before a shell command or a simulator tool call        | Refuses a command that starts a dev server, a simulator or a native build directly. Refuses a direct `gh pr merge`, `gh stack merge` or merge API call, and names `bun run pr merge`. Hints at the `bun run pr` command that replaces a raw `gh pr checks` or `gh run view --log`, and lets it run |
| `after-edit`        | After an edit                                          | Runs the design-system validator on an edited design file, lints the edited files, and sends each problem back to the agent                                                                                                                                                                        |
| `end-of-turn`       | When the agent or a Claude Code subagent ends its turn | Runs the typecheck, the lint and the repository checks on a changed tree                                                                                                                                                                                                                           |

A guardrail file configures a check, a lint rule, a budget or an agent hook.
[`tools/guardrail-files.json`](../../tools/guardrail-files.json) lists them.
The guard starts when kickoff deletes `KICKOFF.md`.

- In Claude Code, the guard shows the user a permission prompt.
- Codex cannot ask from a hook. `guard-guardrails` refuses the edit, and the
  agent asks the user.
- A shell command that writes a file does not trigger the guard. Pre-CI review
  is the control that catches it before pushing, and any change that weakens a
  guardrail file requires the owner's approval.

The end-of-turn hook prints nothing when the checks pass. On a failure, the
agent continues and fixes it. A turn that the hook already continued ends,
so the hook never loops.

Codex runs a project hook only after you trust it. Open `/hooks` in Codex,
and trust each hook once.

`check-agent-hooks` fails when the two configs run different hooks. Codex has no subagent stop, so `SubagentStop` is the one hook that only Claude Code registers. It also
fails when `.github/CODEOWNERS` drifts from the one-way-door tier of
`.clutch/risk.yaml`.
`mise exec -- bun tools/codeowners.ts --write` regenerates it.

## Guardrail files

A guardrail file configures a check, a lint rule, a budget, a test rule or an
agent hook. A loosened guardrail lets drift in, so a person reviews each
change that loosens one.

- [`tools/guardrail-files.json`](../../tools/guardrail-files.json) lists them.
  Pre-CI and human review flag a change that makes one weaker for the owner. A change that makes one stronger
  merges like any other. See
  [decision record 0002](https://github.com/eggdev/clutch/blob/main/docs/contributing/decisions/0002-merge-most-prs-with-no-human.md).
- The list itself is not in the one-way-door tier. A change to it merges as
  any other change, see [decision record 0005](./decisions/0005-the-owner-signs-off-what-cannot-be-paid-back.md).
- In a session, a change to a guardrail file comes from the owner, or the
  owner allows the session to make it. See
  [decision record 0006](./decisions/0006-no-cap-on-the-blocking-checks.md).
- `check-guardrail-coverage` finds the tool scripts that the root targets,
  the lint config and the hook configs run. It follows their `@tools/`
  imports, and reads each file path in them. It fails when no guardrail
  pattern covers a file that one of them reads.
- A file that tooling reads but that sets no rule goes under `exempt`, with
  the reason.

Each escape hatch lives in a guardrail file, so the review sees it:

| Escape hatch                                                                                                  | Where it lives                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| An override that turns a lint rule off                                                                        | `oxlint.config.ts`                                                                                                                                                                                                                                                                                                                                                                                                                 |
| A raised file-size budget                                                                                     | `tools/file-size-budgets.json`                                                                                                                                                                                                                                                                                                                                                                                                     |
| A screenshot baseline replaced with CI's shot                                                                 | `bun run visual pull`, which rewrites `__screenshots__/*.png`; the PR body gives the reason                                                                                                                                                                                                                                                                                                                                        |
| Pixel noise a screenshot may show without a baseline change                                                   | `maxDiffPixelRatio` in `packages/journeys/testing/visual.ts`: 0.1% of the pixels                                                                                                                                                                                                                                                                                                                                                   |
| A core journey failure state that the product does not have                                                   | `clutch.yaml`, `coreJourneys.<name>.without`, with a reason for each one                                                                                                                                                                                                                                                                                                                                                           |
| A sensitive path that its journeys prove                                                                      | `.clutch/risk.yaml`, `journeys:` on the rule                                                                                                                                                                                                                                                                                                                                                                                       |
| A migration line that loses no data: `DROP CONSTRAINT`, `DEFAULT`, `NOT NULL`, `INDEX`                        | `.clutch/risk.yaml`, the migration `lines` rule                                                                                                                                                                                                                                                                                                                                                                                    |
| Deleted merged migrations during a migration-tool or dialect switch                                           | `tools/check-migrations.ts`, `migrationToolChanged`                                                                                                                                                                                                                                                                                                                                                                                |
| A knip ignore or entry                                                                                        | `knip.jsonc`                                                                                                                                                                                                                                                                                                                                                                                                                       |
| An import exception                                                                                           | `primitives.yaml`, `exceptions`                                                                                                                                                                                                                                                                                                                                                                                                    |
| A transaction-safe service                                                                                    | `primitives.yaml`, `transactionSafe`                                                                                                                                                                                                                                                                                                                                                                                               |
| A dependency override                                                                                         | `tools/dependency-overrides.yaml`                                                                                                                                                                                                                                                                                                                                                                                                  |
| Local CI jobs on a PR that a bot opened                                                                       | `authors` of the repository in `~/.config/local-ci/config.yaml`, read in `apps/local-ci/src/plan.ts` (`distrust`): host jobs run only for listed authors                                                                                                                                                                                                                                                                           |
| The owner's approval, which lifts the tier, a weaker journey, a contract break and major changes              | `clutch.yaml`, `automerge.owner`, read in `tools/github/auto-merge-rules.ts` (`ownerApproved`)                                                                                                                                                                                                                                                                                                                                     |
| A kickoff slot deferred to an open issue of `.clutch/issues` after kickoff closes                             | The slot's `deferred to <id>:` text, read in `tools/check-kickoff-slots.ts` (`deferralProblem`). The UX thesis takes none: `check-structure` fails any slot in it after kickoff                                                                                                                                                                                                                                                    |
| The starter base: the root commit of a full clone of a template copy, with KICKOFF.md and no install manifest | `tools/kickoff-strip.ts` (`isStarter`). It skips the contract check's base and each weaker-journey hold but the journey kit's. `check-migrations` passes a deleted migration. `clutch risk` (`apps/cli/src/risk-command.ts`, `starterRemovals` in `tools/kickoff-removals.ts`) gives `low` to each file the strip deletes, and ignores the `clutch.yaml` lines that `config.drop` removes. An added or edited file keeps its tier. |
| A merge on the owner's word, which skips the auto-merge judge but not the checks                              | `tools/github/merge.ts`, `pr merge --owner`                                                                                                                                                                                                                                                                                                                                                                                        |
| A bypass of the main ruleset                                                                                  | `.github/rulesets/main.json`, `bypass_actors`: only the repository-admin role, which the local release, `bun run pr land` (`tools/github/land.ts`) and the Sprig promoter's revert (`tools/sprig/revert.ts`) push as                                                                                                                                                                                                               |
| A check that runs only on main, after the merge                                                               | `.github/workflows/ci.yml` and `sast.yml`, a job's `if: github.event_name == 'push'`; `sprig.main_checks` in `clutch.yaml`                                                                                                                                                                                                                                                                                                         |
| A path kept out of a risk tier                                                                                | `.clutch/risk.yaml`, a rule's `except`                                                                                                                                                                                                                                                                                                                                                                                             |
| A zizmor finding the owner accepted                                                                           | `# zizmor: ignore[<audit>]` in the workflow                                                                                                                                                                                                                                                                                                                                                                                        |
| A file whose old lint violations a ratchet holds                                                              | `.clutch/ratchets.json`: a ratchet that a lint rule reads, such as `no-viewport-reads`                                                                                                                                                                                                                                                                                                                                             |
| An old design finding that the design lint or `check-design-system` lets pass                                 | `.clutch/design-baseline.json`, by file, rule and text with a count. `bun tools/check-design-system.ts --write-baseline` records every finding. See [design baseline](./setup/checks.md#design-baseline)                                                                                                                                                                                                                           |
| Classes or style keys that callers may set on a component beyond layout                                       | `allowedClasses` and `allowedStyles` in the component's `<name>.meta.ts`. A meta is not a guardrail file, so pre-CI and human review read each widening                                                                                                                                                                                                                                                                            |
| A design-system module that needs no metadata                                                                 | The `Outside the system:` line of the Components section of DESIGN.md, a guardrail file                                                                                                                                                                                                                                                                                                                                            |
| A hook that only Claude Code registers                                                                        | `tools/check-agent-hooks.ts`, `claudeOnlyEvents`: `SubagentStop`                                                                                                                                                                                                                                                                                                                                                                   |
| Screen evidence that no push check runs on: PNG files on `refs/clutch/screens/<branch>`, outside every branch | `tools/github/screens-capture.ts` (`pushEvidence`), through GitHub's Git data API. It takes only PNG files, and no branch merges the ref                                                                                                                                                                                                                                                                                           |
| A change that a user can see but that shows no screens                                                        | The PR body's `Screens: none (<reason>)` line, read in `tools/github/screens-gate.ts` (`screensDecision`)                                                                                                                                                                                                                                                                                                                          |
| A screens gate that only warns or is off, or a user-visible path that it skips                                | `clutch.yaml`, `screens.gate: observe` or `off`, and `screens.exclude`                                                                                                                                                                                                                                                                                                                                                             |
| A user-visible change that builds no adopted proposal                                                         | The PR body's `routine: <reason>` line in `## Intent`, or its `Screens: none (<reason>)` line, read in `tools/github/proposals-gate.ts` (`proposalsDecision`)                                                                                                                                                                                                                                                                      |
| A proposals gate that only warns or is off                                                                    | `clutch.yaml`, `proposals.gate: observe` or `off`                                                                                                                                                                                                                                                                                                                                                                                  |
| A flaky test or journey screenshot kept out of the blocking runs                                              | `tools/flaky-tests.json`, with an issue and an expiry                                                                                                                                                                                                                                                                                                                                                                              |
| An observed check, which only prints a warning                                                                | `observedTargets` in `tools/validate.ts`. `check-scope` holds how a check leaves it. See [observed checks](./setup/checks.md#observed-checks)                                                                                                                                                                                                                                                                                      |
| A branch pushed with no Git hook                                                                              | The install with `--ignore-scripts`, or `core.hooksPath`, in `.github/workflows/`, `tools/release/publish.ts` (`ghGit`), `tools/github/land.ts` and `tools/sprig/revert.ts`                                                                                                                                                                                                                                                        |
| A Semgrep false positive                                                                                      | `nosemgrep: rule-id -- reason` on the line, which `check-suppressions` enforces                                                                                                                                                                                                                                                                                                                                                    |
| A Semgrep rule off for the whole repository                                                                   | `sast.yml`, `--exclude-rule`                                                                                                                                                                                                                                                                                                                                                                                                       |
| A file that tooling reads but sets no rule                                                                    | `tools/guardrail-files.json`, `exempt`                                                                                                                                                                                                                                                                                                                                                                                             |
| A release range that needs no changeset                                                                       | `tools/check-changeset.ts`, `onlyReleases`                                                                                                                                                                                                                                                                                                                                                                                         |
| A changeset written for a Renovate PR                                                                         | `renovate.json`, `postUpgradeTasks`                                                                                                                                                                                                                                                                                                                                                                                                |
| A fleet repository that the local `gh` user cannot read                                                       | The T3 weekly digest task, which reports each inaccessible repository and goes on. See [weekly digest](https://github.com/eggdev/clutch/blob/main/docs/contributing/capabilities/factory-observability.md#weekly-digest)                                                                                                                                                                                                           |
| Files kept out of the PR size count                                                                           | `clutch.yaml`, `pr_size.exclude`                                                                                                                                                                                                                                                                                                                                                                                                   |
| Which app a web journey drives, with several web apps                                                         | `clutch.yaml`, `journeys.webApp`                                                                                                                                                                                                                                                                                                                                                                                                   |
| Lockfiles, snapshots and `.clutch/` out of the size count                                                     | `apps/cli/src/labels/compute.ts`, `sizeExcluded` (a guardrail file)                                                                                                                                                                                                                                                                                                                                                                |
| A revert rehearsal kept out of the revert metric and the tighten issue                                        | The `drill` label on the reverted PR, in its timeline; `tools/github/revert.ts`                                                                                                                                                                                                                                                                                                                                                    |

<!-- kickoff: The GitHub handle or team that owns the guardrail files. Replace @eggdev with it in .github/CODEOWNERS; tools/codeowners.ts keeps it when it regenerates the file. -->

## Working agreements

- Keep changes scoped. Split large work into smaller steps.
- Put the verification commands you ran in the PR description.
- Update docs in the same change when a workflow or constraint shifts.
- Document when to use a new pattern in the change that adds it.
- Turn on a new rule everywhere at once. Fix each violation in the same change,
  or in a few short sessions before the rule merges. The one exception is a
  shrink-only ratchet for a rule that an adopted repository turns on late. Its
  count for each file may only go down. See
  [decision 0001](https://github.com/eggdev/clutch/blob/main/docs/contributing/decisions/0001-allow-shrink-only-ratchets.md).
- On request, the [`pr-recap`](../../.agents/skills/pr-recap/SKILL.md)
  skill writes a PR recap block: the primitives touched, the risk and a diagram.

## Keep docs from drifting

The checks in `tools/` catch most drift on each change. They find:

- missing file references
- changelog language
- decision record numbering
- the `AGENTS.md` budget
- leftover kickoff slots
- workflow references
- undocumented dependency overrides

[Review](./review.md) holds the rules that no check catches yet. Author
sessions apply those rules before opening a PR. When a check covers a rule,
delete the rule from `review.md`.

Record follow-up work as an issue. Leftovers from a migration follow
[delete what is off the common path](../principles/delete-off-the-common-path.md).
Remove them in the same change when safe. Otherwise, open an issue with the
[cleanup form](../../.github/ISSUE_TEMPLATE/cleanup.yml). Its "Ready when"
field is a criterion that a person can prove true or false. A code comment is
never the only record of a leftover. Report a bug with the
[bug form](../../.github/ISSUE_TEMPLATE/bug.yml), one bug in each issue.

## Weekly gardening

A T3 scheduled task runs each Monday at 14:00 UTC. Skip while a gardening PR
is open. Work on a `gardening/<date>` branch, add a changeset, run validation,
and open one PR through the normal delivery commands. Pre-CI review and GitHub Actions check the result. Never push maintenance directly to the default branch.
`clutch metrics --verdicts` lists each auto-merge dry-run verdict that the
owner has not graded. See
[grade the verdicts](../../.agents/skills/deliver/references/pull-requests.md#grade-the-verdicts).
The pass:

1. Read the review comments of the week's merged PRs, and the reverts. Find a
   mistake that repeats. Read delivery records for repeated owner
   interventions and rework.
2. Turn a repeated mistake into a candidate rule only with evidence. The same
   mistake occurs in at least 2 PRs, as review comments or reverts. It has a
   trigger that you can read from a diff. Name both PRs and the trigger. A
   week with no such repeat needs no rule.
3. Make 3 independent attempts to disprove each candidate, one for each angle.
   Use one subagent for each attempt. Drop the candidate when one attempt
   succeeds.
   - Find merged PRs of the last 30 days that the rule flags, though they were
     right.
   - Find a check, a lint rule or a review rule that already covers the
     mistake.
   - Argue that the pattern is not a mistake, or that a cheaper fix removes its
     cause.
4. Add each candidate that survives to [`review.md`](./review.md), in the form
   that its section "Add or remove a rule" asks for. Add it only when no
   check, lint rule or type can hold the rule. When one can, propose that
   guardrail in the PR body, as
   [promote learning into enforcement](#promote-learning-into-enforcement)
   says.
   The PR body has a section "Candidate rules". For each candidate, it gives
   the rule text, the trigger, the 2 PRs and the result of each attempt. A
   dropped candidate is listed too.
5. Delete stale guidance from `docs/contributing/`, and tighten unclear steps.
6. Delete each rule from [`review.md`](./review.md) that a check covers.
7. Close each cleanup issue whose "Ready when" criterion is true, in the PR
   that removes the leftover.
8. Take the reverts first. For each revert of the week, a merged PR whose head
   branch starts with `revert/`, add a regression test. Its test fails on the
   reverted change and passes on `main`. Name the reverted PR in a comment above
   it. List each revert under "Reverts" in the body, with its test and a 2-3 line
   re-land plan.
9. Read the week's friction with `clutch friction list --since 7d --json`,
   the tests of [`tools/flaky-tests.json`](../../tools/flaky-tests.json) that
   expire within 7 days, and the `## Babysit log` of each merged PR. Its
   `reran as flaky` lines name flaky tests, as the
   [babysit skill](../../.agents/skills/babysit-pr/SKILL.md) says. Fix at most
   3 items, the reverts of step 8 included. Take the ones that cost the most or
   repeat, and a `ux` entry before a tooling entry. A `ux` entry becomes one
   narrow rule, with its reason, in `DESIGN.md` or `docs/design/`. Pair it with
   a check, a lint rule or a journey assertion when one can catch the defect.
   A fixed entry leaves `.clutch/friction.jsonl` in the same PR, and the body
   names it by its `at` time. An expiring flaky test is fixed or deleted, as
   [flaky tests](./testing.md#flaky-tests) says, so it leaves the quarantine.
10. Find the stale design proposals in `docs/design/proposals/`, as
    `bun tools/check-proposals.ts --stale` lists them. An `adopted` record whose
    issue is `done` becomes `current`, and its prototype goes. List each
    `proposed` record older than 14 days in the PR body, as waiting for the
    owner. See the [design-proposal](../../.agents/skills/design-proposal/SKILL.md)
    skill.
11. Run `mise exec -- bun run validate`, and fix what it reports. The
    `check-changeset` target fails in that run, because the workflow writes the
    changeset later, from the PR title. The pass writes no changeset. The
    workflow formats the edits and runs `validate` again before the commit.
    When it fails, the job fails and opens no PR.

A gardening PR that adds a rule to `review.md`, or changes a guardrail file,
waits for the owner's approval of its head. A PR that only deletes a rule can
merge with no person. See
[auto-merge](../../.agents/skills/deliver/references/pull-requests.md#auto-merge).

Many small cleanups cost less than one large rewrite.

<!-- kickoff: The day of the gardening pass, as a T3 scheduled task, and the person who reviews its pull requests. -->

## References

- OpenAI Engineering, "Harness engineering: leveraging Codex in an agent-first
  world" https://openai.com/index/harness-engineering/
