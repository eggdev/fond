# Releases

Each merge to `main` is a release with a semver version. A changeset in each
pull request says how large the change is. The release turns the changesets
into one version and one section of `CHANGELOG.md`.

## Changesets

A changeset is one Markdown file in `.changeset/`. Its frontmatter names the
bump, and its body is a one-line summary for the changelog:

```md
---
'clutch': minor
---

feat(cli): add clutch init
```

- `patch` is a fix or maintenance, `minor` is a feature, and `major` is a
  breaking change.
- `mise exec -- bun run pr open` writes the changeset from the conventional PR
  title when the branch has none. `fix` gives `patch`, `feat` gives `minor`,
  and `!` gives `major`.
- The gardening workflow writes its PR's changeset the same way, from the
  title the agent returns.
- Self-hosted Renovate writes a `patch` changeset for each of its PRs, from
  the PR title. A post-upgrade task runs
  `tools/release/renovate-changeset.mjs`. See
  [Renovate](./dependencies.md#renovate).
- `check-changeset` fails a change outside `.clutch/` that has no changeset.
  A release on `main` needs none. Its range may touch only the release output:
  deleted changesets, `CHANGELOG.md`, and the `version` of the root
  `package.json`. Each of its commits must be a `chore(release): vX.Y.Z`
  commit whose `package.json` holds that version, on the first-parent line of
  `origin/main`. A release never arrives in a pull request, so a PR commit with
  a release subject still needs a changeset. Anyone may push a release, so the
  author does not count. Its tests are in `tools/check-changeset.test.ts`.

## Versions and the changelog

A release reads every pending changeset. The largest bump decides the next
version in the root `package.json`. The release adds one section to
`CHANGELOG.md`, with the summaries grouped by bump, and deletes the changesets.
A stack that merges at once is one release, with one line for each pull
request.

## Release locally

No GitHub Actions workflow releases. The owner decided on 2026-12-01 that all
CI runs on local runners. Run the release from any clone:

```sh
mise exec -- bun run release
```

[`tools/release/publish.ts`](../../../tools/release/publish.ts) releases the
default branch of `origin`. It works in a temporary worktree of that branch, so
your checkout and its uncommitted work stay as they are. When changesets are
pending, it does these steps:

1. It writes the version and `CHANGELOG.md` from the changesets.
2. It regenerates `.clutch/TRACKER.md` from the issue files with
   `clutch issues --write`.
3. It builds the `clutch` binaries, when the repository has `apps/cli`.
4. It commits them as `chore(release): vX.Y.Z`, with your git identity.
5. It pushes the commit to the default branch and the tag `vX.Y.Z` in one
   atomic push, so a refused push leaves no tag behind. The push carries no
   other tag, even with `push.followTags` set.
6. It publishes a GitHub release with the changelog section as its notes and
   the binaries.

With no pending changesets, it makes no release. When the issue files changed
the tracker, it commits `chore(tracker): regenerate the tracker` instead, and
otherwise it does nothing. So a run is always safe. Pull requests never commit
the tracker, so two open PRs never conflict on it.

When a PR merges between the fetch and the push, the push fails and nothing
lands. The command says so and exits 1. Run it again: the next run picks up
every pending changeset. When the push lands but `gh release create` fails, the
command prints the command that finishes the release.

The release commit and push run with the repository's Git hooks off. The commit holds only release output of a branch whose checks
already passed, and the pre-push hook would run every test and journey again.

`bun run pr merge` runs the release after each merge, through `release()` in
`tools/release/publish.ts`, then deploys. When the release fails, `pr merge`
exits 1; run `mise exec -- bun run release` by hand. The
release tests push to a local bare remote, in `tools/release/publish.test.ts`.

## The release bot

The release uses no bot. It pushes with your own login: the `gh` login for a
GitHub HTTPS remote, or your SSH key. A protected `main` refuses a direct push,
so the `main` ruleset in `.github/rulesets/main.json` gives the repository admin
role a bypass. Only a repository admin can release. Apply the ruleset with
`mise exec -- bun run clutch ruleset --apply`.

The bypass is `always`, because the release pushes to `main` directly. It
also lets an admin merge a PR past any rule of the ruleset. The ruleset does
not require a code owner's review.

The release and the deploy use no Actions secret and no release bot key. The
other workflows that still mint the bot's token are removed in their own PRs,
as CI moves to local runners. See [CI credentials](./ci-credentials.md). The
ruleset does not list the bot, so none of them can push to `main` directly.

## The clutch binary

[`tools/release/binaries.ts`](../../../tools/release/binaries.ts) compiles
`apps/cli` with `bun build --compile` for Linux and macOS, on x64 and arm64.
Each release carries one `clutch-<os>-<arch>.tar.gz` per platform, with one
`clutch` file inside. mise's `github:eggdev/clutch` backend picks the archive
for the machine. Only Clutch has `apps/cli`, so a project's release has no
binaries.

## A project's changelog

`CHANGELOG.md` holds the releases of its own repository. Install and sync never
copy the changelog or the pending changesets of Clutch. Install and
`clutch init` give a new project a `CHANGELOG.md` with a title and no entries,
and `.changeset/README.md`. The project's first release writes its first entry.

[`tools/release/changeset.ts`](../../../tools/release/changeset.ts) holds the
format, the bump rules and the changelog section.
