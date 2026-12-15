# Agent review

Author sessions review their own changes before opening or updating a pull
request. There is no host CI `agent-review` check and no CI review merge gate.
The review rules live in [review](./review.md).

## Pre-CI author-session review

Before pushing or calling `bun run pr open`, inspect the local diff against the
base branch in the session:

1. Select the rules that the diff triggers with
   [`tools/github/review-rules.ts`](../../tools/github/review-rules.ts):

   ```sh
   git diff origin/main...HEAD > /tmp/pr.diff
   bun tools/github/review-rules.ts /tmp/pr.diff
   ```

2. Check every triggered rule from [review](./review.md) and each [finding level](./review.md#finding-levels). Fix
   `blocking` defects before pushing, escalate `owner` items to the owner in
   the session thread, and address clear `note` items.
3. For a change that touches a file a user can see, inspect its captured
   [screens](#screens) at phone and desktop widths in both appearance modes.
4. Run `mise exec -- bun run validate` before pushing.

Projects may also enable an external review integration such as Cursor Bugbot,
CodeRabbit, or a GitHub Actions review workflow when desired. See
[ai-review-bot](./capabilities/ai-review-bot.md).

<!-- kickoff: Which pre-CI review passes and external review bots the repository runs before opening a PR. -->

## Screens

The base's `screens.paths` in `clutch.yaml` name the files that a user can see.
When a change touches one, `bun run pr open` and `bun run pr shots` capture the
affected screens at phone and desktop widths, before and after. They push those
captures onto `refs/clutch/screens/<branch>` and write the `## Screens` table
into the PR body.

During pre-CI review in the author session, inspect each captured screen against
`DESIGN.md` and `docs/design/ux.md` when present. Check designed states (loading,
empty, error, pending), copy restraint, and one primary action. Check visible labels
without internal words or raw errors, long text, and both widths in both color
schemes.
`pr merge` gates missing screens and missing direction lines; see
[screens](../../.agents/skills/deliver/references/pull-requests.md#screens).

## Labels

Each PR carries labels that tools and people route on:

| Label            | Set by                                                     | From                                                                                                                  |
| ---------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `kind/<type>`    | `clutch labels`                                            | The conventional type of the PR title, such as `kind/fix`.                                                            |
| `area/<part>`    | `clutch labels`                                            | Each workspace package or top folder the PR touches, such as `area/cli`.                                              |
| `size/<S to XL>` | `clutch labels`                                            | The changed lines. Above `pr_size.warn` the run warns, and it never fails.                                            |
| `risk/<tier>`    | `clutch labels`                                            | The paths in `.clutch/risk.yaml`. See [risk](../../apps/cli/README.md#risk).                                          |
| `one-way-door`   | A person                                                   | The change is one-way. See [two-way and one-way doors](../principles/two-way-doors.md).                               |
| `revert`         | `bun run pr revert`                                        | The merged PR's [revert](./operations/rollback.md#revert-a-merged-pull-request) started.                              |
| `drill`          | A person                                                   | Add it to a merged PR before `pr revert` to rehearse a revert. The revert does not count toward the revert metric.    |
| `needs-owner`    | `bun run pr ask`                                           | An issue waits for the owner, when no T3 thread can reach them. The issue holds the question in the fixed form.       |
| `babysit:stuck`  | The [babysitter](../../.agents/skills/babysit-pr/SKILL.md) | A cap or a conflict stopped it. Its `## Babysit log` comment says why, and the session tells the owner in its thread. |
| `babysit:off`    | A person                                                   | The babysitter leaves the PR alone.                                                                                   |

`clutch labels` prints the `kind/`, `area/` and `size/` labels, and `clutch risk`
gives the tier. No job applies them on each push. No job creates the other
labels either: `bun run pr ask`, the babysitter and `pr revert` create the
label that they add. `risk/one-way-door` comes from paths. `one-way-door` is a person's call
about a change that the paths do not show, such as one that breaks a hard
invariant.
