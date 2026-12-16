# Delivery

For a feature, fix or refactor, follow the
[`deliver` skill](../../.agents/skills/deliver/SKILL.md). `$deliver`, `/deliver`
or "follow the deliver skill" starts it. An ordinary request for end-to-end
implementation follows the same workflow. Kickoff defines the project; delivery
works inside those decisions.

The [agent workflow](./agent-workflow.md) connects project definition, runnable
setup, research, design and delivery. Its phases use this task's single record
and existing states; they do not add approval turns or a second tracker.

## Ownership

The owner chooses outcomes, product tradeoffs and the shipping destination.
The agent extracts a brief, implements, reviews, verifies, fixes defects and
continues through the authorized destination. The owner does not have to ask
for each quality pass or say "continue" between routine steps.

Use existing session authorization. A request to build a feature does not by
itself authorize a production release, paid service or unrelated queue work.
Do preparatory work before asking for an approval that the project requires.
Follow [one-way doors](../principles/two-way-doors.md) at the affected action.

## One record per task

The [task-record procedure](../../.agents/skills/deliver/references/task-records.md)
owns the brief, states, ready queue, evidence and resume format. Keep status in
the existing tracker, with `.clutch/issues/` as the fallback when no writable
tracker is available. Architecture docs describe the system, not task progress.

The brief records the outcome, exclusions, criteria, references, dependencies
and destination. Capture decisions from the conversation instead of giving
the owner a blank form. Group routine design choices into one proposal. Ask
only for unresolved decisions whose consequences the code cannot establish.

## Tools and skills

The [skill selection reference](../../.agents/skills/deliver/references/skill-selection.md)
routes to installed Emil skills for design, implementation, review and release
preparation. Read them in sequence. Missing optional skills do not excuse
skipping verification, and explicit-only skills keep their invocation policy.

The project's commands own repeatable setup and checks. The agent owns
investigation and judgment. `clutch worktree` owns task environments. It uses
plain git worktrees. Sprig owns how a change reaches `main` and production. See
[Sprig](./operations/sprig.md). The host owns scheduling, delegated tasks and
wakeups when those are requested and supported. Delivery works with the
project's existing tools when T3 is absent.

For repository-specific proof, use the committed
[`verify` skill](../../.agents/skills/verify/SKILL.md). Only
[`setup-verification`](../../.agents/skills/setup-verification/SKILL.md) creates
or maintains that executor and its journeys. The executor and tools work without
the authoring skill. Each repository has one verify entry point, including
monorepos; platform and flow are selections inside it. For signed Linear Todo
events, follow [`deliver-linear`](../../.agents/skills/deliver-linear/SKILL.md).
Linear holds the authoritative task, and its actual status UUIDs map to the
execution stages. Todo authorizes build, verification and a PR. The required
checks must pass at the tested head, after pre-CI [review](./review.md) in the
session, before the PR is declared ready. Local CI on the owner's machine runs the checks; the
repository runs no GitHub Actions. `bun run pr merge` then runs the auto-merge
judge in the session, which decides the merge by risk tier. The owner
merges one-way-door PRs, PRs that weaken a journey, contract breaks and major
changes. Without Sprig, each merge is a release. With Sprig, the promoter
releases and deploys the default branch after it verifies it. See [land](#land).

## Land

With Sprig on, the default destination of a change is `bun run pr land`, not a
PR. `sprig.land` in `clutch.yaml` sets the highest risk tier that lands:
`off`, `low` or `medium`. A project without the `sprig` block has `land: off`
and merges through PRs. Kickoff removes the block from a new project, and the
project turns it on in `clutch.yaml`.

```sh
mise exec -- bun run pr land [--issue CL-123] [--dry-run]
```

Run it from the task branch, after the task's own proof. Commit the task as
`done` on the branch first, because the landing is its merge. Commit a
changeset too: `land` writes none, and `validate` refuses a change without one. `land` does
these steps in a temporary checkout of `origin/main`:

1. It refuses a dirty checkout, a run on the default branch, `sprig.land: off`
   and a branch with no commits ahead of `origin/main`.
2. It builds a merge commit of the branch, `Land <branch>: <first subject>`,
   with the trailers `Sprig-Land`, `Risk` and `Issue`. A merge conflict
   refuses the landing: merge `origin/main` into the branch, then run `land`
   again.
3. It refuses a change above `sprig.land`, by the rules of the
   [auto-merge judge](../../.agents/skills/deliver/references/pull-requests.md#auto-merge).
   It also refuses a change that the judge holds for the owner: a weaker
   journey, a contract break or a major change.
4. It refuses a change that a user can see. The screens and direction gates
   stay in the PR flow.
5. It runs `sprig.check` on the merged tree, by default
   `mise exec -- bun run validate`.
6. It pushes the merge to `main`. When `main` moved, it merges again on the
   new tip, up to 5 times, with no new checks. It never force-pushes.
7. It deletes the remote task branch, and writes a local record under
   `<git common dir>/sprig/landings/<sha>.json`.

`--dry-run` does every step but the push. A refusal names the next step. A
change that `land` refuses goes through a PR, as do one-way-door paths, visible
changes and any change that the owner wants to see.

The promoter in `tools/sprig/` verifies `main` after each landing. It moves the
`sprig.verified` branch to the newest verified commit, then releases and
deploys only verified commits. It reverts a landing that breaks `main`.
`land` itself never releases or deploys, and neither does `pr merge` while
Sprig is on.

## Checks

A PR merges on `validate`. GitHub Actions runs `validate` on what the PR
changes, and it is the one required status check of the `main` ruleset. Author
sessions run pre-CI [review](./agent-review.md) before opening or updating a PR.
`pr open` writes the verification record and captures the
screens of a visible change in the session, and `pr merge` refuses a head
without them. See [decision 0016](./decisions/0016-ci-checks-run-on-github-actions.md).

`journeys`, `secrets`, `commits` and `sast` run after the merge. GitHub Actions
runs them on each push to `main`, and `sprig.main_checks` in `clutch.yaml`
names them. The gate and the promoter trust a check run of the GitHub Actions
app and a status of the local CI login. For one check, the newer of the two counts. The Sprig promoter judges
each commit of `main` on the required checks and those. It promotes, releases
and deploys only a commit where all of them passed. A red check gets
a rerun, then a bisect, then a revert of the change that broke it, with a
comment on its PR. Local CI runs those reruns and bisect steps as
`local-ci test` requests. While a check of `main` is red, the merge judge merges
nothing but a revert. When the promoter cannot revert, it asks the owner and
promotes nothing until `main` is green. See [Sprig](./operations/sprig.md).

The pre-push hook runs `validate --changed` against the pushed base. `pr wait`
and `pr merge` read the full status at the start and at the end. In between
they read one GraphQL query, a minute apart at first and up to 5 minutes apart.
So many sessions can share the GitHub rate limit.

## Pull requests

The [pull request procedure](../../.agents/skills/deliver/references/pull-requests.md)
owns how a PR opens, stacks and merges. `mise exec -- bun run pr` runs each
GitHub step with the user's own `gh` login, so every session does the same
thing. Each PR opens ready for review. A PR that builds on another open PR takes that PR's branch as its base. The bases form a linear stack with no GitHub stack link, and `pr merge` merges it from the bottom up.
With Sprig on, a PR is for a change that `land` refuses.

## Evidence before handoff

[Verification setup](./setup/verification.md) defines how to run the project
and reach the states needed for review. Each acceptance criterion needs an
observed result at the tested revision. Automated tests, runtime exercises and
craft reviews answer different questions; none substitutes for all the others.
Running the app end to end matters more than tests. `pr open` writes a
verification record on each PR from the verify receipts. The gate in
`clutch.yaml` enforces it: a PR with a missing flow opens only with
`--unverified "<reason>"`. `pr merge` refuses a head with no finished agent
review. See
[verification record](../../.agents/skills/deliver/references/pull-requests.md#verification-record).

A change that a user can see shows its screens. `pr open` runs the touched
features' journeys and writes each touched screen into the PR body. The body
shows phone and desktop widths in each appearance mode of the product, before
and after. A theme with a dark palette of its own shows light and dark; a
theme that looks the same in both shows one mode. `pr shots <number>` captures
them again after a push. A change with no visible effect says
`Screens: none (<reason>)`. `pr merge` refuses a visible change with neither.
See [screens](../../.agents/skills/deliver/references/pull-requests.md#screens).

The capture runs web journeys only, so it refuses a change that touches only
native screens, and says how to show them. Lease an iOS or Android device from
the [device pool](./setup/native.md#the-device-pool), as the
[verify skill](../../.agents/skills/verify/SKILL.md) says. Run the native
journey of each touched screen with
`mise exec -- bun run journey --native <ios|android>`. Each `shot` step saves
`<name>.png` in `test-results/journeys/native/runs/<time>-<platform>/<journey>/`.
Drag those PNGs into the PR's `## Screens` section, and add the line
`Screens: none (native only: <journey> on <device>, shots above)`, which the
gate reads. A native change that a user cannot see writes
`Screens: none (<reason>)` alone.

A UI review produces findings. The agent fixes confirmed defects inside the
brief and rechecks their behavior. Unrelated improvements stay in the queue.
When three fix rounds do not clear the same check or the same blocker, the
session stops and asks the owner. The ask gives what failed, the three
fixes that the session tried with their evidence, and the smallest decision or
action that unblocks the work. A rerun of a flaky check is not a fix.

The handoff leads with the working result and evidence. Name missing checks
and the exact owner decision separately. An authorized release includes checking
the released build, not just starting its build job. A preview deployment may
stay available. Release local review resources unless the owner explicitly
requested a live session with its managed timeout.

## Improve the process from use

Use request-to-destination time, routine owner interventions and post-review
rework from task records to find the next bottleneck. Keep useful product
discussion distinct from prompts to restart, review again or continue.

During [gardening](./harness-engineering.md#weekly-gardening), compare those
records with review comments. Fix one recurring cause with the strongest cheap
guardrail. Measure the same signals on the next tasks; more automation earns
its place by reducing delivery time or owner effort without increasing rework.
