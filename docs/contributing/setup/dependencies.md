# Dependencies

How the repository checks its npm dependencies. Both checks run in
`validate`. See [checks](./checks.md).

## Exact versions

Each dependency is pinned to an exact version in its `package.json`. An
upgrade is a reviewed change. These are the template's core pins:

| Package                                                                         | Version |
| ------------------------------------------------------------------------------- | ------- |
| `effect`, `@effect/platform-bun`, `@effect/sql-sqlite-bun`, `@effect/ui-native` | 4.2.0   |
| `better-auth`                                                                   | 1.7.29  |
| `react` (native peer)                                                           | 19.3.1  |
| `vite`                                                                          | 8.3.5   |
| `tailwindcss`, `@tailwindcss/vite`                                              | 4.3.3   |

[Renovate](#renovate) opens the upgrade PRs.

An Effect major version is a planned upgrade for every package at once.

## Renovate

A T3 scheduled task runs Renovate 44.186.4 daily at 04:17 UTC, using the
local `gh` credentials. It reads [`renovate.json`](../../../renovate.json).

The config keeps the PR count low:

- Renovate opens new PRs only before 06:00 UTC on Mondays, with at most 3 open.
  The daily runs rebase open PRs and handle security fixes.
- One PR holds every minor and patch update. A major update gets its own PR.
  Nx, oxlint and oxfmt have their own group, since they move together.
- No version younger than 3 days is proposed. A security fix waits 3 days too,
  but skips the weekly schedule. This matches `minimumReleaseAge` in
  `bunfig.toml`, so `bun install` accepts each update.
  An early install needs the owner's approval, a config comment with the reason
  and removal date, and a tracker issue to remove the exception.
- `rangeStrategy: pin` keeps exact versions.
- Each PR has the `dependencies` label and a `chore(deps):` commit, so the
  `commits` check passes.
- Each PR carries its changeset. A post-upgrade task runs
  [`tools/release/renovate-changeset.mjs`](../../../tools/release/renovate-changeset.mjs),
  which writes a patch changeset named after the branch. The task allows
  only that command.

Renovate updates action pins in the workflows that local CI executes through act.
The authenticated user needs permission to update those files.

Dependabot security updates stay off, so updates come only from Renovate. The
GitHub vulnerability alerts stay on, because Renovate reads them.

Each PR waits for a person to merge it. `renovate.json` sets
`automerge: false` and `platformAutomerge: true`. Set `automerge` to `true` to
let GitHub's own auto-merge merge each dependency PR once the required checks
pass. No script in the repository does the merge.

The hosted Mend Renovate app is an alternative. Run only one updater for the
repository; the host task supports the changeset command in `renovate.json`.

## Production audit

The `audit-prod` target runs [`tools/audit-prod.ts`](../../../tools/audit-prod.ts).
It reads the advisories for each production dependency in `bun.lock` with
`bun audit --prod`. An unaccepted high or critical advisory fails the target.
Moderate and low advisories print warnings and do not fail. Dev dependencies are out of scope, because they do not
ship.

The target asks the registry for advisories, so it needs network access. Nx
does not cache it, because the advisories change when the code does not. A
network failure fails the target with no advisory list. Check the connection
and the registry setting, then run the target again.

Fix a failure in this order:

1. Run `mise exec -- bun audit fix`. It upgrades each package to the lowest
   safe version in its declared range.
2. If no safe version is in range, upgrade the direct dependency that pulls the
   package in.
3. If a release has a fix that the range excludes, add an
   [override](#overrides) that pins a safe version, and document it.
4. If no release has a fix, the owner decides. An accepted advisory is an
   entry in [`tools/accepted-advisories.yaml`](../../../tools/accepted-advisories.yaml)
   with its reason and the event that removes it. The target fails on an
   entry whose advisory is gone from the audit, so a stale entry cannot stay.

## Overrides

Bun reads `overrides` and `resolutions` in the root `package.json`. Each key
forces one version of a package across the whole tree. An override hides the
choice from the package that asked for another version, so each one needs a
reason.

[`tools/dependency-overrides.yaml`](../../../tools/dependency-overrides.yaml)
holds one entry for each override: the package, the advisory or bug that it
closes, and the event that removes it. `check-dependency-overrides` fails when:

- An override has no entry, or an entry has no `reason` or no `revisit`.
- An entry names a package with no override. Delete the stale entry with the
  override.
- `package.json` repeats a key at any depth. JSON keeps only the last value, so
  the first one does nothing.

## Patches

Bun applies each file in `patches/` that `patchedDependencies` in the root
`package.json` names. A patch changes the code of a dependency, so each one
has a section here with its reason and the event that removes it.

## Native peers

The native app pins Expo 58.1.0 and React Native 0.88.1. React 19.3.1 is
present as the native platform's peer dependency. Application code uses
Effect UI instead of React components. The web app has no React dependency.
The One and vxrn patches and NativeWind overrides are removed.

## Effect UI

The `effect` package ships Effect UI: `effect/ui`, the HTML host
`effect/ui/html`, the HTML kit `effect/ui/kit` and their `testing` modules.
The native host is `@effect/ui-native`, released with `effect` at the same
version. Keep every `effect` and `@effect/*` package at one version, and
verify both platforms on each upgrade.
