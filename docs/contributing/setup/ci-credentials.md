# CI credentials

Each credential that CI and delivery use, what it can reach, and why it is not
OIDC. Change a credential only with the owner. `clutch.yaml` records the
`oidc_ci` decision.

The owner decided on 2026-12-01: no GitHub Actions, and all CI runs on local
runners. The release and the deploy run locally with the owner's own login, and
use no Actions secret and no release bot key. On 2026-12-09 the owner decided
that a PR waits only for `validate`. `journeys`,
`secrets`, `commits` and `sast` run on `main` after the merge. The same day
the owner moved those checks back to GitHub Actions, for throughput. See
[delivery](../delivery.md#checks) and
[decision 0016](../decisions/0016-ci-checks-run-on-github-actions.md).

## The owner's own login

| Step                     | Credential                                 | Needs                                     |
| ------------------------ | ------------------------------------------ | ----------------------------------------- |
| `bun run release`        | the `gh` login, or the SSH key of `origin` | the repository admin role to push to main |
| `tools/deploy.ts deploy` | the `gh` login                             | write access to commit statuses           |
| `clutch ruleset --apply` | the `gh` login                             | the repository admin role                 |

The release pushes to `main` through the admin role's bypass in the `main`
ruleset. No deploy key and no app token can push to `main`. See
[releases](./releases.md#release-locally).

## Workflow secrets

No workflow reads a secret. `ci.yml` and `sast.yml` run on GitHub Actions with
the read-only `GITHUB_TOKEN`. They run `validate` on each PR, and every job on
each push to `main`. Local CI runs a job of them through act only
when the Sprig promoter asks for a rerun. Gardening, the security pass, Renovate, the flake hunt and the weekly digest
run on this machine in T3 scheduled tasks. They use the logins above and the
host's logged-in Claude CLI. See [dependencies](./dependencies.md#renovate).

Nothing reads the `CLAUDE_CODE_OAUTH_TOKEN`, `ANTHROPIC_API_KEY`,
`CLUTCH_APP_PRIVATE_KEY` and `CLUTCH_APP_ID` Actions secrets and variables.
Removing them from the repository settings is the owner's call.

## Why there is no OIDC

GitHub OIDC replaces a stored secret with a short-lived token from a cloud
provider. CI here deploys to no cloud. A Claude plan token has no OIDC
exchange. A GitHub App has no OIDC login, so its private key is the only way
to mint its tokens. So `oidc_ci` is waived.

Move to OIDC when CI starts to deploy to a cloud. Then replace the waiver with
`oidc_ci: adopted`.
