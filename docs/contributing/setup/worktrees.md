# Worktrees

Run several tasks in one repository at once, each in its own checkout. Each
checkout has its own branch, dependencies, ports, data and test output, so the
tasks do not share state. `clutch worktree` makes and removes the checkouts.
See [the CLI](../../../apps/cli/README.md#worktree).

```sh
mise exec -- bun run clutch worktree new cart-total --issue CL-201
mise exec -- bun run clutch worktree list
mise exec -- bun run clutch worktree rm cart-total
mise exec -- bun run clutch worktree prune --dry-run
```

Nothing removes a checkout when its PR merges. `clutch worktree prune` removes
each one whose PR is merged or closed and that holds no work a PR lacks. It
also removes a clean checkout whose changes are all in the base, with or
without a PR. It does so once nobody has used that checkout for 24 hours. Examples are a lane merged
through an integration PR, and a review checkout. Run it on a schedule, such as nightly, so
finished checkouts do not pile up.

## What each checkout has of its own

| State                      | Where it lives                                 | Why it does not collide                                                                                                                  |
| -------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Dependencies and git hooks | `node_modules`, installed by the setup         | Each checkout runs `bun install`.                                                                                                        |
| Dev servers                | `https://<branch>.<app>.localhost:1355`        | Portless runs one proxy on port 1355 and gives each server its own port. In a linked worktree it adds the branch name to each host name. |
| Dev run record and lock    | `.data/dev.lock`, `.data/dev-run.json`         | Both are in the checkout. `dev --stop` stops only the servers of its own checkout.                                                       |
| Local database             | `apps/api/.data/app.sqlite`                    | SQLite keeps its file in the checkout. Tests use in-memory SQLite.                                                                       |
| Journey output             | `test-results/journeys`, `test-results/visual` | Playwright writes in the checkout. Each journey runs against its own checkout's dev servers.                                             |

Port 1355 is shared on purpose. It is the one proxy, and it routes by host
name. The API's `PORT` default of 4000 and the web app's `DEV_API_URL`
fallback apply only outside `bun run dev`, which sets both.

## Settings

The `worktree` block of `clutch.yaml` sets where the checkouts go, which
untracked files to copy, the setup commands, and the check command:

```yaml
worktree:
  root: ../clutch.worktrees
  copy: [.env.local]
  setup: ['mise trust --quiet', 'mise exec -- bun install']
  check: mise exec -- bun run validate
```

Without the block, the checkouts go in `../<repo>.worktrees`, and nothing is
copied. The setup is the two commands above, and the check is `validate`.
mise refuses a config file in a new folder until it is trusted.
`clutch worktree new <slug> --check` runs the check after the setup, and
exits with its result.

## Remove a checkout

`clutch worktree rm <slug>` refuses a checkout with uncommitted changes, or
with commits that neither the base nor a remote branch holds. Push the work,
or pass `--force` to lose it. It stops that checkout's dev servers first,
through `bun run dev --stop` and leaves other checkouts running. Portless
removes the Serve registrations of the apps it stops. If shutdown interrupts
portless, Clutch removes only recorded Serve rules still pointing at those
apps. Prune uses the same cleanup and deletes only merged branches.
If stop fails, both commands keep the checkout. If an older checkout's stop
fails on a legacy Serve rule, rebase that checkout or resolve the rule before pruning.

## An external database

The template's database is SQLite, so each checkout has its own file. A project
with an external database, such as a Postgres server, must give each checkout
its own database name. `clutch.yaml` has no hook for that yet. Add one when a
project needs it.
