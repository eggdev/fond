# Protected default branch (PR-only, required checks)

A protected default branch takes changes only through pull requests that pass the required checks.

## Why

Clutch adds this practice, so it has no rank in the research data. When many agents work in parallel, one direct push can break every branch. Branch rules make the checks a gate, not advice.

## Detection

`clutch doctor` reports this capability as present when the `protected_main` remote probe passes. Doctor checks the probe on GitHub only with `--remote`. Without that flag, it reports the capability as unknown. See the `protected_main` entry in [the registry](./registry.yaml).

The probe needs pull requests and the `validate` check on the default branch. When `.github/rulesets/main.json` exists and GitHub has a ruleset with its name, the probe also compares them, as `clutch ruleset` does. Any difference makes the capability missing. Examples are a missing required check, no code owner review, or an extra bypass actor. The report names each difference and the fix: `mise exec -- bun run clutch ruleset --apply`. When the session cannot read the ruleset, the capability is unknown.

## Adopt

Keep the ruleset in `.github/rulesets/main.json`, so a change to branch
protection is a reviewed change to a file. Sync manages the file, so a new
required check reaches each project. This repository's file is the example.

1. Require a pull request before each merge. Dismiss stale approvals after a
   push. Require 0 approvals. With code owner review
   (`require_code_owner_review: true`), only a pull request that changes a
   path in `.github/CODEOWNERS`, the one-way-door paths, waits for the owner's
   approval. This repository's file sets it to `false`, by the owner's
   decision, so GitHub holds no pull request for a code owner. Before a
   one-way-door pull request merges, the coordinator asks the owner. See
   [approval](../../../.agents/skills/deliver/references/pull-requests.md#approval).
2. Allow merge commits only, so the rule matches `bun run pr merge`.
   Do not require review threads to be resolved. An open thread is advice, and the
   [babysitter](../../../.agents/skills/babysit-pr/SKILL.md) still answers each one.
3. Require the status check that runs the canonical check command. This
   repository requires only `validate`, which runs on what the PR changes.
   `journeys`, `secrets`,
   `commits` and `sast` run on `main` after the merge, where the Sprig
   promoter reverts a change that breaks them (see
   [delivery](../delivery.md#checks)). GitHub Actions runs them. The file pins no app with `integration_id`, so a commit status with the owner's
   login also passes, as local CI posts for a rerun. This is a weaker
   proof, and the owner accepts it. Any login with write access can post a
   status of the same name and pass the rule.
4. Block force pushes and branch deletion.
5. Add bypass actors. Only the repository admin role bypasses, always:
   `"actor_type": "RepositoryRole", "actor_id": 5`. Then the local release can
   push its commit and tag to the default branch with the owner's login. See [releases](../setup/releases.md#release-locally). The bypass is
   `always`, because the release pushes directly, so an admin can also merge
   past any rule.
6. Run `mise exec -- bun run clutch ruleset --apply`. It creates each ruleset
   in `.github/rulesets/`, or updates the one with the same name with PUT.
   Run it again after each change to a file. Without `--apply`, it only
   compares the files with GitHub, and exits 2 when one differs.
7. Run `mise exec -- bun run clutch doctor --remote` to confirm the result. It
   prints how each ruleset file compares with GitHub, and `--check` fails when
   one differs.
8. Set `protected_main` to `adopted` in `clutch.yaml`.

## Waive

Set `protected_main` to `waived` in `clutch.yaml` with a reason. A waiver is reasonable for a personal scratch repository, or for a repository on a host other than GitHub.
