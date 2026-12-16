# Pull requests and stacks

Every pull request in a project follows these rules. The commands below do the
GitHub steps. Use these commands. Do not hand-write `gh` calls or polling
loops, so each session and each project does the same thing. The
[command index](./commands.md) lists every command.

## Set up once per machine

```sh
mise install
mise exec -- bun run pr doctor
```

`mise.toml` pins the GitHub CLI version. `doctor` checks that version and the
sign-in. Run each command below through `mise exec`, so the pinned `gh` runs.

## Open a pull request

```sh
mise exec -- bun run pr open --title "<sentence>" --body-file <file>
```

- Open each PR ready for review. Never open a draft.
- Write each commit and the PR title as a Conventional Commit:
  `type(scope)!: subject`, such as `fix(cli): keep the project value`. The
  `commit-msg` hook checks each commit, and `open` checks the title. `fix` is a
  patch release, `feat` is a minor one, and `!` marks a breaking change.
- Each PR carries a changeset in `.changeset/`. `open` writes one from the
  title when the branch has none. See
  [releases](../../../../docs/contributing/setup/releases.md).
- Fill every section of `.github/pull_request_template.md` in the body file.
- `open` pushes the branch first, so the pre-push checks run.
- When the branch already has an open PR, `open` replaces its body.
- After you rebase your own branch, run `open` again with `--force`. It pushes
  with `--force-with-lease`, which refuses when someone else pushed to the branch.
- To change only the body, run `bun run pr body <number> <file>`.
- `open` writes the verification record as the first line of the
  "Verification" section. See [verification record](#verification-record).
- `open` captures the screens of a change that a user can see, and writes them
  into the "Screens" section. See [screens](#screens).
- `open` opens a new PR as the user, with the `gh` login. See
  [who opens the pull request](#who-opens-the-pull-request).
- `open` marks the branch's issue `done` in the PR head, before it pushes. A
  merge can come as soon as the checks pass, so the merged default branch must
  already say `done`. A branch with no issue id is left alone. The first open
  has no PR number yet, so it sets `done` without the PR link. The next `open`
  adds the link.
- `bun run pr ready <id> <number>` is optional. It adds the PR link to the
  issue, once the PR exists. It makes no commit when the issue already says
  `done` with that link.
- A ticket branch, such as `<project>/<prefix>-1000-fix-the-total`, has no issue file.
  A ticket id has 4 or more digits, and an issue id has 3. On a ticket
  branch, `open` commits no file in `.clutch/issues`. It adds the acceptance
  criteria of the ticket to the body, unless the body has that section, and
  it links the PR to the ticket with `clutch tickets link`. See
  [tickets](https://github.com/eggdev/clutch/blob/main/.clutch/README.md#tickets).

### Verification record

`open` builds the record from the receipts of the verify runner, never from
text that the agent writes. It does these steps:

1. It finds the flows that are due. A flow is due when its `paths` in
   `.agents/skills/verify/verification.json` match a changed file. Both the
   map at the base and the map at the head count, so a PR cannot remove a flow
   for itself. A Markdown file needs no flow. A journey flow with no `paths`
   covers its feature folder.
2. It reads each passing receipt under `$DELIVERY_EVIDENCE_ROOT`. Each receipt
   holds the Git tree id of the files that the flow ran on. A receipt counts
   when no file that differs between that tree and the head is in the
   `paths` of its flow. A receipt of a stale run does not count.
3. It writes one line, and removes each other body line that starts with
   `Verified: `. `bun run pr body` writes the line too, with no gate.

`open` stops when it cannot find `origin/<base>` or the diff fails. Run
`git fetch`, or pass the right `--base`.

Run a flow again after a change to a file that it covers. This includes a
change that a merge with the base brings in.

The line is one of these forms:

- `Verified: notes-sync, installer`: each flow that is due passed.
- `Verified: docs-only`: the change is Markdown only.
- `Verified: incomplete (passed: notes-sync; missing: installer)`: some due
  flows have no receipt.
- `Verified: incomplete (missing: installer)`: no due flow has a receipt.
- `Verified: incomplete (no flow covers these files)`: no flow maps the change.

`verification.gate` in `clutch.yaml` sets what a missing flow does. The
stricter value of the base and the head applies. A value that is not one of
these three stops `open`.

- `enforce`, the default: `open` refuses the PR before it commits or pushes,
  and names the flows to run. `--unverified "<reason>"` lets it through, and
  adds `; unverified because: <reason>` inside the brackets of the record.
- `observe`: `open` prints that the gate would block the PR, and goes on. The
  records are the log.
- `off`: `open` writes the record and does nothing else.

Clutch and the template enforce the gate. Under `observe`, 40 of the 60 PRs
merged before 2026-12-08 said `Verified: incomplete`. To list the merged PRs
that went out unverified, with their reasons, run this query:

```sh
gh pr list --state merged --limit 200 --search 'in:body "unverified because"'
```

### Screens

A change to a file that a user can see shows its screens in the PR body. The
`screens` key of `clutch.yaml` holds the settings:

- `paths`: globs of the files that a user can see. The default takes the web
  and native app source (including `*-web` and `*-native` hosts),
  each feature's `web/` and `native/` folders and
  `packages/design-system/ui/`.
- `exclude`: globs that `paths` matches but a user cannot see. The default
  leaves out tests, specs, stories, screenshot baselines, Markdown and
  component metadata (`*.meta.ts`).
- `gate`: `enforce`, the default, `observe` or `off`.
- `modes`: the appearance modes that `snap` captures, `[light, dark]` or one
  of them. Without it, the theme decides, as
  [screenshots](../../../../docs/contributing/setup/verification.md#screenshots)
  says.

`tools/github/screens-gate.ts` holds the defaults and reads the section. To
capture the screens of PR `<number>` again after a push, run this from its
branch, at its pushed head:

```sh
mise exec -- bun run pr shots <number>
```

`open` runs the same capture before its push, so the review of the head can
read the screens. `tools/github/screens-capture.ts` does these steps:

1. It lists the changed files that `paths` takes. With none, it does nothing.
2. It runs the web journeys of each touched feature, or of every feature for a
   shared file. Only journeys that call `shot(name)` or `snap` count. A journey that
   fails stops the capture.
3. It keeps the phone and desktop shots of each screen, in each appearance
   mode that `snap` captured. See
   [screenshots](../../../../docs/contributing/setup/verification.md#screenshots)
   for how the modes come from the product.
4. It puts the PNG files on the ref `refs/clutch/screens/<branch>` through
   GitHub's Git data API. The ref is no branch, so no clone and no push check
   carries the images. It refuses a file that is not a PNG image.
5. It writes the "Screens" section of the PR body. Each screen has a row for
   each width and mode. Before is the committed baseline at the merge base,
   and after is the capture of the head. The section's first line names the
   head.

A visible change with no journey that takes a shot gets no screens: add a
`shot` to the journey at each touched screen. The web journeys cannot show a
native screen. So a change to native screens alone gets no capture, and the
refusal says what to do: run the native journey on a leased device, put its
shots in the section, and write the none line below, as
[delivery](../../../../docs/contributing/delivery.md) says. A capture that
fails in `open` is a note, and the PR still opens.

A change that a user cannot see, such as a rename that keeps every label, writes
one line in the section: `Screens: none (<reason>)`. `open` keeps that line.
`bun run pr body` keeps the screens of the PR's current section when the new
body file has neither screens nor that line.

`pr status` shows the screens state, and `pr merge` refuses a visible change
without a reason or paired phone and desktop captures. Each screen and
appearance needs both widths from the marked head and evidence revision.
The gate checks the links. Inspect the actual renders. Screens of an
earlier head still count when no file a user can see changed from that head to
the PR's head, such as after a push of docs, tests or metadata. GitHub's compare
reads that diff, and the earlier head must be an ancestor of the head.
`pr status` then names the head that the screens show. Under `observe`,
`merge` prints that it would refuse, and goes on.

### Direction

A change to a file that a user can see names its direction in the `## Intent`
section, so the direction comes before the code. Write one of these lines:

- `Design: docs/design/proposals/<slug>.md (adopted B)`, for a build of an
  adopted [design proposal](../../design-proposal/SKILL.md). On the base
  branch, the record's status must be `adopted` or `current`, with the same
  `adopted` letter. So a PR never adopts the direction that it builds. A build
  that changes the record keeps that letter, such as the last build, which
  marks it `current`.
- `Proposal: docs/design/proposals/<slug>.md`, for the PR that opens,
  iterates or adopts a proposal. It changes that record, which stays
  `proposed` or becomes `adopted`. Each visible file that it changes sits in
  the folder of the record's `prototype`, which is a `proposals/` folder.
- `routine: <reason>`, for a routine change, such as
  `routine: copy fix inside the adopted settings spec`.

A change with `Screens: none (<reason>)` has no visible effect, so it needs no
direction. `pr merge` reads the record on GitHub, at the base branch and at
the head. The `proposals` key of `clutch.yaml` holds the `gate`: `enforce`,
the default, `observe` or `off`. `tools/github/proposals-gate.ts` reads it.
`pr status` shows the direction, and `pr merge` refuses a visible change that
names none, or names a record that does not back it. Under `observe`, `merge`
prints that it would refuse, and goes on.

### Who opens the pull request

The session opens each PR with the user's own `gh` login, and the agent
commits as the owner, with the owner's git identity and a `Co-Authored-By`
trailer that names the agent. The contribution graph credits the owner. No
workflow and no bot takes part: the repository runs no GitHub Actions.

GitHub never lets a PR's author approve it, so the owner cannot approve their
own agent's PR on GitHub. The main ruleset asks for no approving review
count. It asks only for a code owner's review on the paths that CODEOWNERS
lists, and its bypass is the repository-admin role, so the owner's login
merges a PR that waits for them. See [approval](#approval).

### Approval

`.github/CODEOWNERS` lists the path rules of the `one-way-door` tier of
`.clutch/risk.yaml`, and the main ruleset requires a code owner's approval. So
GitHub requires the owner's approval on a PR that changes one of those paths.
The ruleset's bypass is the repository-admin role, so the owner's own login
can still merge such a PR. The owner opens each agent PR through the session,
so the owner cannot approve it on GitHub, and says so in the session instead.
`tools/codeowners.ts` generates the file, and `check-agent-hooks` fails when it
drifts. After a change to the one-way-door tier, run
`mise exec -- bun tools/codeowners.ts --write`.

Four kinds of PR wait for the owner without a GitHub approval rule:

- A rule with `lines`, such as a workflow line that gives a write grant. CODEOWNERS cannot express it, so auto-merge holds
  the PR by its `one-way-door` tier.
- A PR that weakens a journey or a budget, or removes a screen or a route.
  Auto-merge holds it, by the comparison in `tools/github/weaker-journeys.ts`.
- A PR that makes a contract break. Its diff changes `contract.json`, and the
  snapshot names the break. Auto-merge holds it, whatever its tier, and
  `pr status` names the break and reports the PR as not ready.
- A major change. Its title has `!` before the colon, or a changeset in its
  diff names a major bump. Auto-merge holds it, whatever its tier, and
  `pr status` names why and reports the PR as not ready.

Do not merge any of these kinds with `pr merge` until the owner says so. A model
finding holds neither `pr status` nor `pr merge`. The session still answers it.

The owner's word is the last step. Each PR opens with the owner's own login,
and GitHub forbids an author to approve their own PR, so a GitHub approval
cannot lift a hold. The session asks the owner in its thread. Once the owner
agrees, the session or the coordinator runs `bun run pr merge <number>
--owner`, which lifts the tier, a weaker journey, a contract break and a major
change. It is still pinned to the head, and the clean checkout, the checks,
the trusted statuses and the readiness gates still apply. A later push needs
the owner's word again. The judge still lifts the holds for an approval from
`automerge.owner` on a PR that another login opened, such as a bot's
(`tools/github/auto-merge-rules.ts`).

## Follow a pull request to green

Between open and merge, the session that opened the PR stays with it and runs
the [babysit-pr](../../babysit-pr/SKILL.md) skill. Each round syncs the PR with
its base by merge, answers every review thread and comment, fixes what needs a
fix, resolves each answered thread and keeps a `## Babysit log` comment. The
open review thread does not hold a merge. No
workflow or schedule does this for the session. In T3, the session watches the
PR, and each change to its checks or reviews starts the next round. Elsewhere,
`pr wait` blocks until the checks finish.

| Command                                 | When to use it                                                                                                              |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `bun run pr status <number> [--json]`   | Before each decision. It shows the required checks, the dry-run verdict, the review decision and the mergeable state at the head commit. A PR that a rule still blocks, such as one waiting on a code-owner review, is not ready. A check that is not required, such as one that runs on `main` after the merge, shows under `Not required` and holds nothing. |
| `bun run pr wait <number> [--timeout 30m]` | After a push. It waits until no required check is pending and GitHub shows the commit that the checkout has, then prints the status. It reads the full status at the start and at the end, and one GraphQL query in between: first after a minute, then twice as long each time, up to 5 minutes. It exits 0 when the PR is ready, 1 when it is not, and 2 at the timeout. |
| `bun run pr failures <number>`          | When a check failed. For a GitHub Actions job, it reads the failed steps with `gh run view --log-failed`. Otherwise it reads the check's local CI log, `~/.local/state/local-ci/logs/<owner>__<repo>/<sha>/<check>.log`, and prints the failed step and the output of every failed Nx task, without ANSI codes. It marks an observed task, which does not fail validate. On a machine that does not run local CI, it says that the log is not there. |
| `bun run pr babysit <number>`           | At the start of each babysit round. It prints the round's plan for each PR of the stack, from the bottom up: each open thread, each unanswered comment, each failed check, and the sync that the branch needs. It keeps each plan in the git directory. |
| `bun run pr babysit <number> --answers <file> [--pushed <sha>] [--sync merge]` | After you decide, fix, validate and push. It replies in each thread, resolves the answered ones, reruns each flaky check once with `local-ci rerun`, writes the `## Babysit log`, and says when to ask the owner in the session's thread. `--stuck "<why>"` logs a round that a cap or a conflict stopped. |
| `bun run pr sync <number, branch or id>` | When GitHub reports the PR as conflicting. The id is an issue id, such as `CL-117`, or a ticket id, such as `CL-1000`. It rebases on the PR's base, takes the base's copy of `.clutch/TRACKER.md` if an older branch still committed it, runs `validate` and pushes with a lease. It stops on any other conflict. For a stacked PR whose base was rewritten or merged, it replays only the PR's own commits, even when another clone rewrote the base. It keeps the PR's base, so a PR in the middle of a stack stays there. After a rebase that you finished by hand, it rebases as usual. |
| `bun run pr ready <id> <number>`        | Optional, once the PR exists. It adds the PR link to the issue's `done` record, commits only the issue file as `chore(tracker): mark <id> done`, and pushes. It makes no commit when the issue already says `done` with that link. The release regenerates `.clutch/TRACKER.md` on `main`. |

Each command reads the repository from the `origin` remote. `sync` takes an
issue id, such as `CL-117` or `SHOP-101`, and finds the branch with the prefix that
`pr.branchPrefix` in `clutch.yaml` names (falling back to `<project>/<prefix>-`, or
`clutch/cl-` when neither is configured). For a ticket id, such as `SHOP-1000`, it
finds the branch under that namespace (`<namespace>/<ticket-id>-`). `sync`
and `ready` change the tracker through `tools/clutch.ts`, so they run the
release binary in a project.

### Pre-CI review

Before pushing or opening a PR, review the local diff in the session against the
triggered rules in [agent review](../../../../docs/contributing/agent-review.md).
Fix blocking defects before the push, and bring owner-tier questions to the owner
in the session thread.

## Stack a pull request on another one

When the work builds on a branch whose PR is still open, the PRs form a stack.
A stack is linear. Each branch sits on the branch below it, and each PR uses
that branch as its base. The bases are the whole stack: `open` links no GitHub
stack, and `babysit`, `sync` and `merge` follow the bases.

1. Find the top branch of the open stack.
2. Make the new branch from that top branch, even when the new work does not
   depend on every PR below it.
3. Run `open` with `--base <top branch>`. It puts the new PR on the top of the
   stack.

When `open` opens a PR on a branch, or moves a PR there, it refuses a base
that no open PR has as its head, or that another open PR already sits on,
before it pushes. A PR that keeps its base opens again, as `sync` does after
the PR below merged. Two PRs on one base make no linear stack, and they can
conflict in generated files. To join such PRs, rebase the second branch onto
the first one. Then run `open --force --base <first branch>` for it again:
`open` moves an existing PR to the base that `--base` names.

GitHub's linked stacks, which `gh stack link` makes, stay out of the workflow.
GitHub merges a PR of a linked stack only through its asynchronous merge API,
which does not pin the checked head. That merge also rebases and
force-pushes the branches above, so their checks, reviews and approvals miss
their new heads. A linked stack takes no auto-merge and no rule bypass either.
Nothing in the workflow reads the link: `babysit`, `sync`, `status` and
`merge` read the bases. A stack that `gh stack link` made still merges: see
[merge](#merge).

### One approval round per batch

A push to an approved PR drops the approval, because the ruleset dismisses
stale reviews. So the owner approves a batch once:

1. Before you ask the owner for approval, put your finished PRs in one stack
   with `open --base`, bottom to top. Each PR is green, with 0 blocking
   findings and its head already marks the issue `done`.
2. Ask the owner in this session's thread to agree to every PR in the stack in
   one sitting, with each PR's link.
3. Run `bun run pr merge <bottom> --owner`, then the same for the next PR, up
   the stack. Each merge points the next PR at the default branch, as
   [merge](#merge) says.
4. After the approval, push only a sync with the base or a blocking fix.
   GitHub dismisses the approval only when a push changes the PR's diff. A
   sync that merges or rebases a moved base, with no conflict, keeps it, as
   [Clutch's CL-419](https://github.com/eggdev/clutch/blob/main/.clutch/issues/CL-419.md) measured. A conflict that the
   sync resolves, or a fix, changes the diff and needs a new approval. A
   `CLEAN` PR merges as it is, since the ruleset does not require an
   up-to-date branch.

## Merge

The session that built the PR merges it, as soon as it is ready, from a clean
checkout at the tip of the default branch:

```sh
git switch --detach origin/main
mise exec -- bun run pr merge <number>
```

`merge` refuses to run anywhere else: HEAD must equal `origin/<default
branch>`, with no local change but `.clutch/friction.jsonl`. So the judge, the
risk command and their dependencies are the default branch's code, never the
PR's. `merge` waits for the checks, refuses a PR that `pr status` does not
call ready, then runs the [auto-merge judge](#auto-merge) in the session. The
judge reads `automerge.mode` and `automerge.step` from the default branch's
`clutch.yaml`, with `git show origin/<default branch>:clutch.yaml`. When the judge lets the PR
through, `merge` merges it as the user, with `gh pr merge --merge`, pinned to
the judged head. When the judge holds the PR, `merge` prints the verdict and
exits 3. The PR then waits for the owner: finish the work that does not
depend on the answer, then ask in this session's thread, in the
[fixed form](../SKILL.md#ask-the-owner), with the PR link that `merge`
prints. Nothing merges the PR while the session is gone. Once the owner
agrees, run `bun run pr merge <number> --owner`, as the hold message says.

Add `--owner` only when the owner told this session to merge this PR. `merge`
then merges with the session's own login, and skips the judge. It still needs
the clean checkout, a ready PR and a passing check run of the GitHub Actions
app or status from the local CI login for each required check. The owner's word lifts a contract break or a major
change, which the owner cannot approve on GitHub on a PR their own login
opened. A plain merge is pinned to the head that was checked, with
`--match-head-commit`.

`merge` refuses while GitHub reports that the PR needs a review
(`REVIEW_REQUIRED`) or has changes requested, and it names the reviewer. A
ruleset's code owner review leaves that decision empty, so `merge` also
refuses a PR that GitHub reports as blocked while a review is still requested.
Only the repository-admin role bypasses the ruleset. The check gives the
message that names the reviewer.

`merge` also refuses a visible change without [screens](#screens) of its head,
or without a [direction](#direction).

The agent hooks refuse `gh pr merge`, `gh stack merge`, a PUT to a PR's merge
API and a GraphQL merge call, so an agent does not merge around these gates
by mistake.

The owner is `automerge.owner` in `clutch.yaml`, else the
default owner in `.github/CODEOWNERS`. A dismissed approval, or one on an older
commit, does not count, and neither does another login's approval.

`merge` only ever makes a plain merge commit, pinned to the checked head. A
stack merge would not keep that pin, so `merge` never runs one. It merges a
stack from the bottom up, and does each step of the stack itself:

1. It refuses a PR with an open PR below it, and names the bottom PR of its
   stack to merge first.
2. A PR whose base has no open PR, and whose base the default branch already
   holds, as the branch of a merged PR, is the bottom of its stack. `merge`
   points it at the default branch with `gh pr edit <number> --base main`,
   waits until GitHub says whether it merges, then checks it as any PR. A base
   that is not in the default branch is refused.
3. GitHub refuses a plain merge of any PR in a linked stack, the bottom one
   too. On that refusal `merge` unlinks the stack with the Stacks API that
   `gh stack unstack` calls (`POST /repos/<owner>/<repo>/stacks/<number>/unstack`),
   and merges again with the same pin. GitHub keeps every branch, PR and base.
4. After the merge it points each open PR on the merged branch at the default
   branch. The repository keeps a merged branch, so GitHub does not retarget
   them on its own. A retarget that fails is only a note: the next `merge` of
   that PR points it at the default branch (step 2).

The rest of the stack stays a plain chain of bases. `merge` never links it
again: a linked stack would refuse the next plain merge the same way, and
GitHub's own stack merge would rebase the branches above.

Without Sprig, each merge to the default branch is a release. When `sprig.land` in
the default branch's `clutch.yaml` is not `off`, `merge` skips the release and
the deploy, and prints that the promoter ships the default branch once it
verifies it. `merge` reads that setting before the merge, so a PR cannot change
how its own merge ships. Without Sprig, after the merge, `merge` runs
`release()` of `tools/release/publish.ts`, as `mise exec -- bun run release`
does, and prints the released version, or that nothing was pending. Then it
runs `deploy()` of `tools/deploy.ts` on the tip of the default branch, not
the merge commit, so it never rolls back the release commit or a newer merge.
It does nothing when `clutch.yaml` names no `deploy:`. Each runs even when the other failed.
Then it prints the latest result of each check of `main`: the required
checks and `sprig.main_checks`, which GitHub Actions runs on each push. It does not
wait for them. `journeys`, `secrets`, `commits` and `sast` run there, after the
merge, not on the PR. Under Sprig, the promoter reverts the change that turns
`main` red. Without Sprig, revert the PR with `bun run pr revert <number>`, as
[rollback](../../../../docs/contributing/operations/rollback.md#revert-a-merged-pull-request)
says. While a check of `main` is red, the judge merges nothing but a revert.

The exit code of `merge` says what comes next:

| Exit | Meaning                                 | Next                                                                            |
| ---- | --------------------------------------- | ------------------------------------------------------------------------------- |
| 0    | Merged, released and deployed, or merged under Sprig, which the promoter ships. The output ends with local CI's status of `main`. | Report the task done. When `main` is red at the merge, revert or fix forward. |
| 1    | `merge` refused before it merged: the PR is already merged, the checkout is not the default branch, a check failed, or the PR is not ready. Or it merged, and the release or the deploy failed. | Read the output and fix what it names. Before a merge, run `merge` again. After one, run `bun run release` to publish and `bun tools/deploy.ts deploy` to deploy main. |
| 3    | The judge holds the PR for the owner.   | Finish the work that does not depend on the answer. Ask in this session's thread, in the fixed form, with the PR link. After the owner agrees, run `merge <number> --owner`. |

The default branch takes no direct pushes but a [landing](#land), so a task
cannot become `done` after its merge. The PR head makes it so: `open` commits the task as `done`
before it pushes, and the merge makes that true. When a PR closes without a
merge, set its task back to `todo` in the next branch.

## Land

With Sprig on, a change at or below `sprig.land` that a user cannot see does not
need a PR. Land it from the task branch:

```sh
mise exec -- bun run pr land [--issue CL-123] [--dry-run]
```

Commit the task as `done` and a changeset in `.changeset/` on the branch first.
`land` writes neither, and `validate` refuses a change with no changeset.

`land` (`tools/github/land.ts`) builds a merge commit of the branch on
`origin/main` in a temporary checkout, so your checkout stays as it is. Its
message is `Land <branch>: <first subject>`, with the trailers
`Sprig-Land: <branch>`, `Risk: <tier>` and `Issue: <id>`. The issue comes from
`--issue`, or from a branch such as `clutch/cl-123-<slug>`. A merge commit keeps
the first-parent history of `main` in the shape that the release tools read.

`land` refuses, and pushes nothing, when:

- the checkout has a change that is not committed, or HEAD is the default
  branch, or the branch has no commit ahead of `origin/main`.
- `sprig.land` in the default branch's `clutch.yaml` is `off`.
- the branch does not merge cleanly. Merge `origin/main` into the branch,
  resolve, commit, and run `land` again.
- the risk tier of the landing, by `clutch risk` with the default branch's
  rules, is above `sprig.land`. A one-way-door path is above every value.
- the [judge](#auto-merge) would hold a PR of it for the owner: a weaker
  journey or budget, a contract break, a commit subject with `!` or a major
  changeset.
- the change touches a file that a user can see, by `screens.paths`. The
  [screens](#screens) and [direction](#direction) gates stay in the PR flow.
- `sprig.check`, by default `mise exec -- bun run validate`, fails on the merged
  tree. Its output shows as it runs.

A refused change goes through a PR: open it with `bun run pr open` and merge it
with `bun run pr merge`. Open a PR also when the owner wants to see the change.

Then `land` pushes the merge to `main` with the `gh` login and the hooks off,
since the check already ran. When `main` moved, it fetches, merges again on
the new tip without the checks, and pushes again, up to 5 times. It never
force-pushes. After the push it deletes the remote task branch, and writes a
local record to `<git common dir>/sprig/landings/<sha>.json`. `--dry-run` does
every step but the push.

`land` never releases or deploys. The promoter (`tools/sprig/`) verifies `main`,
moves the `sprig.verified` branch to the newest verified commit, and releases
and deploys only verified commits. It reverts a landing that breaks `main`.
`land` exits 0 when it landed, or when a dry run passed, and 1 when it refused.

## Auto-merge

The auto-merge judge (`tools/github/auto-merge.ts`) judges one pull request of
this repository, never a fork's. `bun run pr merge` runs it in the session, as
the user. No workflow and no schedule runs it, so a PR merges only while a
session drives it. An agent PR is one on a `<pr.branchPrefix><NNN>-<slug>` branch
(configured in `clutch.yaml`, defaulting to `<project>/<prefix>-` or `clutch/cl-`),
a `security/` maintenance branch, or one that a bot opened. A bot PR's branch starts with
`renovate/`, `gardening/` or `revert/`, and its author is a bot. A `revert/`
PR may also come from the local CI login, since `bun run pr revert` opens it
as the user. Any other PR is a person's. The judge says that it is not
judged, and it posts no comment on it.

`automerge.step` in `clutch.yaml` sets how far auto-merge reaches. Each step
takes the PRs of the steps before it:

| Step     | Takes                                                                                         |
| -------- | --------------------------------------------------------------------------------------------- |
| `bots`   | Bot PRs that pass the bot rule, and the revert PRs below.                                     |
| `low`    | Also agent PRs that `clutch risk` gives `low`.                                                |
| `medium` | Also agent PRs that it gives `medium`. |

The revert rule: a `revert/<number>` PR, which `bun run pr revert` opens, merges
at every step. It merges when auto-merge merged PR `<number>` and the revert's
own `clutch risk` tier is `low` or `medium`. It may merge while `main` is red,
because it is the fix. A revert of a PR that a person merged waits for a person.
See [rollback](../../../../docs/contributing/operations/rollback.md#revert-a-merged-pull-request).

A person tightens a path from its `risk-tighten` issue.

The bot rule:

- A Renovate PR may change only versions: `package.json` dependency versions,
  pinned action SHAs in workflows, tool versions in `mise.toml`, the lockfile
  and its own changeset. Each package the lockfile adds must come from the npm
  registry, or from a workspace folder of this repository. Renovate already
  waits out the 3-day release age.
- A gardening PR's `clutch risk` tier must be `low` or `medium`. A gardening
  PR that adds a line to `docs/contributing/review.md`, or changes a file that
  `tools/guardrail-files.json` lists, proposes a rule. It waits for the owner:
  the gardening pass proposes a rule, and the owner approves a new rule. The
  owner's approval of the head lifts this hold, and no other part of the bot
  rule. A PR that only deletes a rule needs no approval (`tools/github/bot-rule.ts`).
At each step, the PR also needs all of these:

- It is open, not a draft, and its base is the default branch. A stacked PR
  waits.
- Each required check of the default branch succeeded on its head commit.
  GitHub Actions reports a check run for each, and local CI posts a commit
  status for a rerun. A check run of the GitHub Actions app counts, and a
  status that the local CI login created: `CLUTCH_CI_LOGIN`, else the `gh`
  user. For one check, the newer of the two counts. A status from another
  login, a check run of another app, or a skipped run counts for nothing. A status is
  weaker proof than a check run. Local CI, the
  session and the owner share one login, so no evidence on GitHub is
  unforgeable by a local actor. The rules guard against a confused agent, not
  an attacker on the owner's machine, and the owner accepted that risk on
  2026-12-01.
- No required check is red on the default branch's latest commit. A red
  `main` stops every auto-merge until it is green again, except a revert PR.
- The PR weakens no journey or budget, and removes no screen or route, by the
  comparison in `tools/github/weaker-journeys.ts`. The owner's approval of the
  head lifts this.
- Its diff makes no contract break. A PR whose diff changes `contract.json`,
  and whose snapshot names a break, waits for the owner. The owner's approval
  of the head lifts this.
- It is not a major change. A PR with `!` in its title, or with a changeset
  that names a major bump, waits for the owner's sign-off. The owner's
  approval of the head lifts this.
- No native journey job failed or is running on its head.

The judge runs from a clean checkout of the default branch, and reads
`clutch.yaml` and `tools/guardrail-files.json` from `origin/<default branch>`
with `git show`, so a PR cannot change the code or the settings that judge it.
It refuses a fork's PR. `automerge.mode` decides what it does:

- `off` prints the verdict.
- `dry-run` comments its verdict at the step, once for each head commit of an
  open, ready agent PR: "would auto-merge", or "would not auto-merge" with the
  reasons. It waits until every required check has finished. The comment asks
  the owner to react 👍 when they agree and 👎 when they do not. `clutch
  metrics` counts those reactions as `dryRunAgreement`.
- `on` merges a PR that may merge at the step, with
  `gh pr merge --merge --match-head-commit <judged head>` as the user, and
  comments that it merged. A PR that GitHub refuses for its linked stack is
  unlinked and merged again with the same pin, as [merge](#merge) says, so
  nothing merges without the pin. Each agent PR also
  gets the dry-run verdict for the next step, so the owner can grade it before
  that step turns on. At the last step, `medium`, there is no next step, so
  `on` posts no verdict.

The `gh` reads of these scripts are retried on a transient GitHub error (a 5xx,
a timeout or a reset connection), up to 3 tries. A write is never retried,
because a 5xx on a write may have taken effect.

To stop every merge that the judge would make, set `automerge.mode` to
`dry-run` on the default branch.

### Grade the verdicts

The owner grades each dry-run verdict on its PR: 👍 when they agree and 👎 when
they do not. `clutch metrics --verdicts` lists each verdict that the owner has
not graded yet, with its reasons and a link. `clutch metrics` counts the owner's
reactions as `dryRunAgreement`, and ignores anyone else's.
