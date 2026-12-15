# Sprig

With Sprig on, agents land changes straight on the default branch. Checks run
after the landing, not before it. The promoter then moves a `verified` branch
to each commit whose checks passed. Only the promoter deploys and releases, and
only verified commits. A red commit gets a rerun, then a bisect, then a revert.

## Ownership

| Concern                              | Owner                                               |
| ------------------------------------ | --------------------------------------------------- |
| Landings on the default branch       | `bun run pr land`                                   |
| The checks of each commit            | GitHub Actions, and local CI for reruns             |
| The verified branch, deploy, release | The promoter (`tools/sprig/`), from `sprig.service` |
| The decision when the promoter stops | The owner, through one `needs-owner` issue          |

## Invariants

- Never force-push the verified branch. It only moves forward, so a deploy
  never rolls production back.
- Never deploy a commit that is older than the verified tip.
  [`tools/deploy.ts`](../../../tools/deploy.ts) refuses it.
- Never release a commit that is not verified. A release at a verified commit
  behind the tip would ship changesets and binaries that no check has passed.
- Never count a status from another login, or a check run of another app.
  Only the check runs of the GitHub Actions app and the statuses of local CI's
  login decide a verdict. For one check, the newer of the two counts.

## Settings

`sprig:` in `clutch.yaml` turns Sprig on:

```yaml
sprig:
  land: medium # off | low | medium
  verified: verified # the branch on origin that the promoter moves
  check: [mise, exec, --, bun, run, validate] # what `pr land` runs on the merged tree
  main_checks: [validate, journeys, secrets, commits, sast] # the checks that verify main
```

The promoter judges each commit on the required checks of the default branch
and `main_checks`. A PR waits only for the required check, `validate`. The checks that run only after the merge, such as `journeys`,
verify `main` here. GitHub Actions runs them on each push. Local CI's
`main.checks` must name each of them, with `push: false`, so the promoter's
reruns and bisect steps run. While one is red on the tip, the merge judge merges
nothing but a revert. See [delivery](../delivery.md#checks).

A local CI `error` status, such as Docker down or a secret it cannot read,
or a cancelled Actions run, is no verdict. The commit stays pending, and the promoter neither promotes
nor reverts it. `bun run sprig status` shows it.

With no `sprig:` block, or with `land: off`, Sprig is off. Then the promoter
does nothing, and `bun run pr merge` releases and deploys after each merge.

## The verified branch

The verified branch names the newest commit of the default branch that the
promoter trusts. When it does not exist, the first tick creates it. It starts at
the newest commit whose checks all passed.

Each tick reads the first-parent commits after the verified commit, oldest
first. GitHub Actions checks each push, and a push can carry several
commits, so many commits have no checks of their own. The promoter moves the verified branch to the newest green commit
with no red commit before it. The push is never forced.

A release or tracker commit from
[`tools/release/publish.ts`](../../../tools/release/publish.ts) is trusted. Its
diff touches only `CHANGELOG.md`, the version fields of `package.json` files,
`.changeset/` and `.clutch/TRACKER.md`. A trusted commit with no checks of its
own takes its parent's verdict, so it promotes with no CI run.

## Deploy and release

After each promotion, the promoter deploys the new verified commit when
`clutch.yaml` names a `deploy:` block. The deploy accepts the tip of the default
branch or the tip of the verified branch, and refuses older commits.

The promoter releases only on quiet green: when the verified commit is the tip
of the default branch. The release commit is trusted, so the next tick promotes
it and deploys it. A release that loses a push race lands nothing. The next
quiet green releases every pending changeset.

## A red commit

The promoter handles the first red commit in the range, one step for each tick.
It never waits for CI. Each tick reads the statuses again and takes the next
step. A status that a newer commit cancelled is no red.

1. **Rerun.** The first red of a check asks local CI to run that check again at
   that commit: `local-ci test <owner>/<repo> <sha> <check>`. One flaky run
   reverts nothing.
2. **Find the culprit.** A second red starts the search between the verified
   commit and the red commit. When only one commit there is not release
   output, it is the culprit.
3. **Bisect.** Otherwise the promoter asks local CI to test the failed checks at
   the middle commit. Each later tick reads the result and halves the window.
   `sprig status` shows the open bisect.
4. **Revert.** The promoter reverts the culprit with `git revert -m 1` on a
   fresh worktree of the default branch's tip. It adds a patch changeset and
   pushes the revert straight to the branch. When the branch moves first, it
   starts again from the new tip.

The revert message is `Revert "<subject>"`, with the trailers
`Sprig-Revert: <culprit sha>` and `Reason: <check> red at <sha>`. For a PR merge,
the promoter comments on the PR. For a landing, it names the branch and the
issue from the landing's trailers. In both cases it files a `risk-tighten`
issue. See [tighten after a revert](./rollback.md#tighten-after-a-revert).

A revert answers each red commit before it. So the first green commit after the
revert promotes, and production skips the broken commits.

## When the promoter stops

The promoter asks the owner one `needs-owner` question, and stops, in these
cases:

- The revert of the culprit conflicts with a later change.
- The culprit is itself a revert.
- No commit explains the red, because only release output changed.
- The default branch has been red for over 60 minutes.

The question names the red commit, so each incident opens one issue. While it
waits, the promoter promotes, reverts, releases and deploys nothing. When the
tip of the default branch turns green, the promoter promotes it and starts
again.

## Run it

`bun run sprig tick` takes one step under a machine lock, so two ticks never
overlap. `bun run sprig watch` runs a tick every 30 seconds, and a failed tick
does not stop it. `bun run sprig status` prints the verified and default branch
tips, each commit's verdict, and any open rerun or bisect. It changes nothing
on GitHub.

The promoter keeps its state in `sprig/state.json` under the clone's git
common dir. The statuses on GitHub stay the source of truth.

### Install the service

The service runs from a dedicated clean clone. Nothing else works in that
clone.

```sh
git clone https://github.com/<owner>/<repo>.git ~/.local/share/sprig/clutch
(cd ~/.local/share/sprig/clutch && mise trust --quiet && mise exec -- bun install --frozen-lockfile)
cp tools/sprig/sprig.service ~/.config/systemd/user/
systemctl --user daemon-reload && systemctl --user enable --now sprig
journalctl --user -u sprig -f
```

Each start updates the clone to the verified branch, or to `origin/main` before
the first promotion, and installs its dependencies. A landing that breaks
`tools/sprig/` so takes effect only after it is verified.
The watch stops after an hour, between two ticks, and systemd starts it again
with the new code. A stop waits for the running tick, so it never cuts a
revert, a release or a deploy short.

## Stop it

- To pause the promoter, run `systemctl --user stop sprig`. Landings keep going,
  but nothing is promoted, released or deployed.
- To turn Sprig off, set `sprig.land: off` in `clutch.yaml` and land that change.
  The promoter then does nothing, and `pr merge` deploys again.

## Related

- [Rollback](./rollback.md)
- [Local CI](https://github.com/eggdev/clutch/blob/main/apps/local-ci/README.md)
