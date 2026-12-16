# Rollback

What to do when a deploy breaks production. When stored data is wrong, a code
rollback does not fix it. Use the data recovery runbook from the
[operations map](./index.md).

## 1. Decide fast

Find the bad commit SHA. The deploy log, the error tracker release and the
health endpoint each show it.

| Symptom                                    | First action                                      |
| ------------------------------------------ | ------------------------------------------------- |
| Health check fails on one service          | Path A on that service, if the safety checks pass |
| Errors rise after a deploy, health is good | Compare the release SHA and the health SHA        |
| Only the UI is bad                         | Path A on the web service                         |
| The deploy changed stored data or a secret | Path B                                            |

<!-- kickoff: Replace the rows with the symptoms for this deployment. Name each service and the health URL that shows its SHA. -->

## 2. Choose the path

| Path                 | What it does                                        | Time         |
| -------------------- | --------------------------------------------------- | ------------ |
| A: platform rollback | The host serves a version it already stores         | Minutes      |
| B: forward fix       | A revert or fix PR merges and `pr merge` deploys it | One CI cycle |

Path A is safe only when all of these are true:

- Each migration in the bad deploy is additive: a new table, a new nullable
  column or a new index. The old code ignores it.
- No secret rotated in the same window. Old code with a new key can end all
  sessions or make encrypted data unreadable.
- The host can restore the version. Some hosts refuse a rollback across a
  storage or binding change.

If one is false, use Path B. Migrations only move forward. See
[two-way and one-way doors](../../principles/two-way-doors.md).

## 3. Path A: platform rollback

1. Freeze merges to the main branch. A new merge queues a deploy that replaces
   the rollback.
2. Never cancel a running deploy. A cancel can stop between a migration and the
   code that needs it. Wait for it to finish, then roll back from the live
   versions.
3. List the versions of each service and pick the target version ID.
4. Roll back callers before callees. A new caller that calls an old callee
   fails. Start with the public service.
5. Check health after each service. Do not wait for the end.
6. Keep the freeze until Path B lands the same code on the main branch.

<!-- kickoff: The commands to list versions, roll back one service and read its health, and the rollback order of the services. -->

## 4. Path B: forward fix

1. Open a revert PR or a fix PR against the main branch. To revert a merged
   PR, run `bun run pr revert <number>`. See
   [revert a merged pull request](#revert-a-merged-pull-request).
2. Merge it with `bun run pr merge <number>` when CI passes. It deploys the
   merge commit and proves it. With [Sprig](./sprig.md) on, the promoter
   deploys the fix once its checks pass on the default branch.
3. Check that health reports the new SHA.

To put a known-good commit live, make it the head of the main branch. Do not
deploy an old SHA by hand. With Sprig on, the deploy also accepts the tip of the
verified branch, and refuses each older commit.

### Revert a merged pull request

Run `bun run pr revert <number>` in a session on the owner's machine. It runs
`tools/github/revert.ts` with the session's own `gh` login. No workflow takes
part. It labels the merged PR `revert`, then:

1. Makes a temporary worktree of the default branch, so the session's own
   checkout stays as it was.
2. Reverts the merge commit on a `revert/<number>` branch, with `-m 1` for a
   merge commit.
3. Commits it as `revert: <original title>`, cut to one 72-character line, with
   a patch changeset. The commit hooks run in the worktree.
4. Pushes the branch and opens the revert PR as the user. Local CI runs on it
   like on any other PR. The PR links the original.
5. Comments on the original PR, and asks for the reason for the revert.
6. Removes the worktree, and prints the revert PR.

An open revert PR is named again, and no second one opens. The session that
started the revert drives the revert PR like its own: it babysits it, then
runs `bun run pr merge` on it. When auto-merge merged the original PR, and the
revert is low or medium risk, the judge passes the revert PR once its checks
pass. The judge accepts a `revert/` PR from the local CI login, which opened
it, so this proof is only as strong as that login. It may merge while `main`
is red, because it is the fix. Otherwise the owner approves it first. When a
later change touches the same lines, the revert conflicts. `pr revert` then
comments on the original PR and opens nothing, so revert it by hand or fix
forward.

### Auto-revert

With [Sprig](./sprig.md) on, the promoter reverts on its own. It reruns a red
check once, bisects to the culprit, and pushes its revert straight to `main`.
A revert it cannot make asks the owner. The rest of this section is for Sprig
off.

With Sprig off, nothing reverts a PR on its own. The session that merged a PR owns `main` after it. `bun run pr merge` prints
local CI's latest status of each required check on `main` after the merge.
Local CI's push mode posts those statuses on each new commit of the default
branch. `merge` does not wait for them.
When `main` turns red after a merge, the session reads the failure, then runs
`bun run pr revert <number>` or opens a fix PR. Main is red when a required
check of the default branch fails, as `tools/github/auto-merge.ts` judges it.
To run a flaky check on `main` again, run
`~/.local/share/local-ci/local-ci rerun <owner>/<repo>#main <check>`.

#### After a failed production proof

[`tools/deploy.ts`](../../../tools/deploy.ts) runs the core journeys on
production after each deploy, and runs them once more on a failure, so one
flaky run asks no one. It posts the result as the `deploy` commit status, for
people to read.

When the deploy command fails, production reports another commit, or the
journeys fail twice, the deploy is red. It posts a `failure` status and asks
the owner one `needs-owner` question that names the commit and the failure. It
starts no revert, because a local deploy cannot tell for sure which PR broke
production. The owner picks the PR, and reverts it with
`mise exec -- bun run pr revert <number>`, or fixes forward.

When `main` is red after a merge, the session drives the revert PR to the
merge before it reports the task. After a merge that the owner made, it tells
the owner and offers `pr revert` or a forward fix.

### Tighten after a revert

When `pr revert` reverts a PR that auto-merge merged, it also files a
`risk-tighten` issue, unless the PR is a drill. The Sprig promoter files one for
each revert it pushes, of a landing or of a PR merge. The issue lists the PR's files with their risk tiers.
It proposes to tighten the path that broke: a one-way-door rule in
`.clutch/risk.yaml`, or a check that catches the break. `clutch metrics` lists
the open `risk-tighten` issues under Watch, so the weekly digest shows them.
Close one with the reason when the path did not cause the break. The next
weekly gardening pass adds the regression test that would have caught the break,
and writes the re-land plan in its PR body.

## 5. After any rollback

1. Check health and the error rate on each service that moved.
2. Confirm that new errors attach to the restored release.
3. Tell the [owner](../project-intent.md#owner) what broke and what you did.
4. Open an issue for each leftover.

## 6. Rehearsal

Rehearse once before launch and once each quarter. Do not roll back during a
rehearsal.

- [ ] Your token has the permission to roll back each service.
- [ ] The account ID is the production account.
- [ ] You can list the versions of each service and record the live version ID.
- [ ] The health SHA of each service matches the main branch head.
- [ ] You can find each secret that a check needs without a chat or an issue.
- [ ] The last deploy passes the Path A safety checks.

To rehearse a revert, add the `drill` label to the merged PR before you run
`bun run pr revert`. The revert PR gets `drill` too, and no `risk-tighten` issue is filed.
A drill does not count toward the revert metric.

## Related

- [Sprig](./sprig.md)
- [Secret rotation](./secret-rotation.md)
- [Fail loudly in the right module](../../principles/fail-loudly.md)
