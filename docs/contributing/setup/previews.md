# Previews

A merge to `main` deploys production. There is no staging step. Whether each PR
also gets a preview deploy depends on the hosting that kickoff chooses. The slot
below records it.

No GitHub Actions workflow deploys. Run
`mise exec -- bun tools/deploy.ts deploy` from a clone. `bun run pr merge`
calls its `deploy()` after each merge, once the release ran, with the tip of
`origin/main` at that moment. `deploy:` in `clutch.yaml` names the
command and the production URL, and a project that names none deploys nothing.
The deploy fetches `origin/main` first and reads `deploy:` from the tip it
deploys, not from the clone. So the merge that adds `deploy:`, such as the
first pull request of a new project, deploys too.

- It deploys only the tip of `origin/main`. A given `<sha>` must be that tip,
  and any older commit is refused, so a deploy never rolls back newer work. It
  checks the tip out in a temporary worktree and runs the command there, so no uncommitted change of
  the clone ships.
- One deploy of a repository runs at a time on the machine. Each one holds a
  lock in `$XDG_STATE_HOME/clutch/<owner>/<repo>/`, by default under
  `~/.local/state`, so a proof never runs against another deploy's code. Only
  the user can read the folder, and a deploy refuses a folder that others can
  open.
- `deploy.revision` names a URL whose body is the deployed SHA or JSON
  `{ revision }` (such as `GET /health` when `APP_REVISION` is set). The
  deploy fails unless it reports the deployed commit. Set `deploy.waitSeconds`
  to poll while a container or PaaS rollout warms up.
- When `deploy.verify` names a command, it runs after the revision check with
  `DEPLOY_URL` and `DEPLOY_SHA`, retrying once on failure before journeys run.
- It runs the core journeys on production, and runs them once more on a
  failure. It posts the result as the `deploy` commit status, for people to
  read.
- Run `mise exec -- bun tools/deploy.ts verify` to prove an already-deployed
  `origin/main` tip without re-running `deploy.command`. It requires
  `deploy.revision` so it never stamps an unverified build green.

When the deploy or its proof fails, it posts a `failure` status and asks the
owner one `needs-owner` question. It reverts nothing. The owner reverts the PR
with `mise exec -- bun run pr revert <number>`, or fixes forward. See
[where journeys run](./verification.md#where-journeys-run) and
[after a failed production proof](../operations/rollback.md#after-a-failed-production-proof).

<!-- kickoff: The hosting for previews, the preview URL pattern, the workflow that deploys it, and what each preview gets of its own (database, storage, mail). Delete this page when the hosting cannot run previews, and say so in local-development.md. -->

## A healthy preview proves nothing about a flow

A green health check shows that the preview started. It does not show that a
journey works. For a change that a user can see, sign in to the preview as a
seed user and walk each flow that the change touches. The PR names those flows.
See the [PR template](../../../.github/pull_request_template.md).

## Destructive automation checks the name first

Each script or workflow that deletes a cloud resource checks the resource name
before the call. The check accepts only the names that the script may delete,
such as the preview prefix. It throws on any other name. This stops a cleanup
script that reads the wrong variable from deleting production.

- Put the guard in the same function as the delete call.
- Cleanup runs again safely. A resource that is already gone is a success.
- A cleanup run reports one failure for all resources that it could not delete.
  It never stops at the first one.

<!-- kickoff: The name guard function and the check that rejects a delete call without it. Until the check exists, pre-CI review flags an unguarded delete. -->
