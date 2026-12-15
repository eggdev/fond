# Factory telemetry (agent spend, CI timing, quality signals)

Factory telemetry records the cost and the results of the agent workflow, such as agent spend, CI time and review findings.

## Why

Rank 28 of the researched practices. More than two in five of the leading repositories use it (44%). Without numbers, a team cannot tell whether a guardrail helps or slows the work. Telemetry shows where the time and the money go.

## Detection

`clutch doctor` reports this capability as present when a workflow file runs `clutch metrics`, or git tracks `.clutch/metrics-baseline.json`. See the `factory_observability` entry in [the registry](./registry.yaml).

## Measure

`clutch metrics` reads the repository through `gh api` GET requests only, so it needs a signed-in `gh` and changes nothing. It runs from a Clutch clone and from the release binary, in any project. `--repo OWNER/NAME` reads another repository, and `--since 30d` widens the window from the default 14 days.

```sh
mise exec -- bun run clutch metrics
mise exec -- bun run clutch metrics --since 30d --json
```

It reports the [factory numbers](#factory-numbers) first. Then it reports these numbers for the pull requests merged in the window:

- Merged PRs, and merged PRs per day.
- The share merged with no human action (`noHumanAction`). It is not autonomy: a review, a comment or the merge by a person counts as an action here. A person acts when a `User` account merges the PR, enables auto-merge, requests or submits a review, or comments. An agent that merges with a person's token counts as that person.
- The merges with no human action by auto-merge step (`noHumanAction.byStep`): `bots`, `low`, `medium` or `unattributed`, the steps of CL-405. A bot comment with `<!-- automerge-enabled:<step>:<sha> -->` decides the step, and `marked` counts those. Without the marker, a bot author or a `renovate/` or `gardening/` branch is `bots`, and the `risk/low` or `risk/medium` label gives the tier step.
- The hours from open to merge, and from the last passing check on the head commit to merge, as p50 and p90.
- Main-red minutes: the time a required check of the default branch was failing. Main turns red when a required check concludes as a failure on a first-parent commit. It turns green when the latest run of each required check on that commit, or a later one, passes.
- Reverts: merged PRs whose title starts with `Revert`, as a rate of the merged PRs, and revert commits on the default branch. A revert with the `drill` label is a rehearsal. It is not counted here. `drills` counts it apart, and its merge commit is left out of the commits.
- Agent share: the PRs and commits with a `Co-authored-by` trailer that names Claude, Codex, Cursor or Copilot. `agents.branch` also counts the PRs whose head branch starts with `pr.branchPrefix` from `clutch.yaml`, `clutch/cl-` by default. The release bot or the operator opens each agent PR, so the branch tells an agent apart, not the author.
- PR size (`prSize`): the changed lines of each merged PR as p50 and p90, and the count of each `size/` label. It counts as `clutch labels` does: lockfiles, snapshots, `.clutch/` and the checkout's `pr_size.exclude` do not count.
- CI: the pending-to-final commit statuses on merged PR heads, their failure rate, and their p50 and p90 duration.
- Issues done: the `.clutch/issues` set to `done` by a PR merged in the window. It is counted only for the checkout, so `--repo` for another repository leaves it null.
- Dry-run agreement: the auto-merge dry-run verdicts commented in the window, from the `<!-- automerge-dry-run:` marker. A 👎 on a verdict is a disagreement, and a 👍 alone is an agreement. `streak` counts the agreements since the latest disagreement and skips unanswered verdicts. P1 ends at a streak of 20, so widen `--since` to reach that far back. Only the owner's reactions count. The grades that the retired Grade verdicts workflow's bot gave in the window also count. The owner is `--owner`, then `automerge.owner` in `clutch.yaml`, then the default owner in CODEOWNERS. With no owner, no reaction counts, and `unavailable.verdictOwner` says so. `--verdicts` lists the ungraded verdicts, the disagreed ones and the streak.
- Watch: what needs a look, in one row. It flags a no-human-action share under 80% and a revert rate over 2%, the P2 exit in `.clutch/PLAN.md`. It also names the main-red minutes and each open `risk-tighten` issue. `pr revert` files a `risk-tighten` issue when it reverts a PR that auto-merge merged. See [tighten after a revert](../operations/rollback.md#tighten-after-a-revert). The weekly digest prints the row for each repository.

`--json` prints the same report for a digest. A field that GitHub does not answer is null, and `unavailable` names the reason. A reader ignores fields it does not know, so later releases can add fields.

## Factory numbers

The factory numbers use Warp's definitions from layer 04 of [C-Suite's factory stack](https://github.com/eggdev/c-suite/blob/main/docs/stack.md#04-improvement). C-Suite's weekly metrics brief reads them for each project:

```sh
clutch metrics --repo eggdev/neighborhood --since 14d --json | jq .factory
```

`factory.definitions` is the version of the rules below, now `warp-2026-11-04`. A change to a rule that changes a number gets a new version, so a reader can pin the meaning. Each number counts the PRs merged in the window. The window ends at the time of the run.

- **Autonomy** (`factory.autonomy`): the share of merged PRs with no human code push before the merge. `humanPushed` lists the PRs with a push.
- **Cycle time** (`factory.cycleTimeHours`): p50 and p90 of the hours from the lane start to 3 events. They are the PR (`toPr`), the first review (`toFirstReview`) and the merge (`toMerge`). `count` is the number of PRs in each. A PR with no review is left out of `toFirstReview`.
- **Reverts** (`factory.reverts`): the share of merged PRs that a later merged PR reverts. `pulls` lists the reverted PRs. `overBrake` is true when the rate is more than 2%. No gate reads it.

`factory.pulls` has one row for each PR. A row gives the lane start, the time the PR opened, its first review and its merge. It also says whether the PR had a human push and whether a later PR reverted it. A reader can check each number from these rows, or put its own lane start in their place.

GitHub does not record each idea in Warp's definitions. Where the data does not agree with a definition, the code uses these rules:

- **A human code push** is a commit on the PR that has no agent `Co-authored-by` trailer and no bot author. These commits are not human pushes:
  - A merge commit with 2 parents, such as the "Update branch" button. It brings in the base branch and adds no code.
  - The commits that `pr open` and `pr ready` make: `chore(changeset): add a <bump> changeset for this PR` and `chore(tracker): mark <id> done`. Older releases made them with no trailer.
  - A commit by a bot, such as Renovate or `pr revert`.
- **Opening the PR** counts as a push when a person opened it. The operator's token or the release bot opens each agent PR, so the PR author does not tell a person from an agent. A person opened the PR when its branch does not start with `pr.branchPrefix`, and its first commit has no agent trailer and no bot author. `--repo` for another repository uses the default prefix, `clutch/cl-`.
- **An agent commit with no trailer** counts as a human push. Agent commits from before the trailer rule count this way too.
- **The lane start** is the earlier of 2 times. One is the author date of the PR's first commit. The other is the author date of the latest commit on the default branch that set `status: in_progress` in `.clutch/issues/<id>.md`, before the first commit. The id comes from the `(ID)` at the end of the PR title, else from the branch name. A PR with no issue file uses the first commit. A rebase keeps author dates. When an agent makes its commits only at the end of its work, the lane start is late, and `toPr` is near 0.
- **The first review** is the earliest submitted review on the PR.

- **A revert** names its target in one of these ways:
  - The `revert/<n>` branch of `pr revert`.
  - `Reverts #<n>` or `Reverts <owner>/<repo>#<n>` in its body or a commit.
  - `This reverts commit <sha>` from `git revert`, with the merge commit or a commit of the target.
  - The title `Revert "<title>"` from GitHub's button, or `revert: <title>` from `pr revert`.

  The revert must merge after its target. It must also look like a revert: a `revert/` branch, or a title or commit that starts with `Revert`. A PR with the `drill` label is a rehearsal. It does not count as a revert or as a reverted PR. The `reverts.rate` above counts the revert PRs. The factory rate counts the PRs that they revert, so the 2 rates can differ.

- **Times** are in hours, rounded to 0.1. A time before the lane start, such as a PR opened before its first commit by a clock out of step, counts as 0.

For the factory numbers, the report reads the timeline reviews of each merged PR. For each PR, it also reads the commits that touched its issue file. It then reads the detail of each such commit from before the first commit of the PR. So the requests grow with the commits of the PRs in the window, not only with the PRs. The GitHub limit is 5,000 an hour for each token, so narrow `--since` when a long window nears it.

## Weekly digest

A T3 scheduled task runs every Monday at 13:00 UTC. For each `fleet` entry,
check out its configured ref and run doctor, metrics and visual-digest with the local authenticated `gh` user. Keep a digest
artifact containing each command's output, and report inaccessible repositories
explicitly. No fleet means there is nothing to read.

## Adopt

1. Run `mise exec -- bun run clutch metrics --json | jq . > .clutch/metrics-baseline.json` and commit it, so later changes have a number to beat.
2. Run `clutch metrics` on a schedule, such as the weekly T3 task that retains a digest.
3. Set `factory_observability` to `adopted` in `clutch.yaml`.

## Waive

Set `factory_observability` to `waived` in `clutch.yaml` with a reason. This capability is extra, so a gap only warns. A waiver is reasonable for a small repository where the owner sees the costs directly.
