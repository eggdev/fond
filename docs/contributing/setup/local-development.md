# Local development

## Tools

[mise](https://mise.jdx.dev) pins Bun and Node in `mise.toml`. Run each command
through it:

```sh
mise install
mise exec -- bun install
mise exec -- bun run validate
```

`bun install` also installs the Git hooks. See
[Git hooks](./checks.md#git-hooks).

`mise.toml` sets `activate_aggressive`, so each command that mise starts finds
the pinned tools first on PATH. An Nx target, a hook or a nested `bun` then runs
the pinned Bun. That holds even when the shell puts another `bun` ahead of mise,
such as one in `~/.local/bin`. A `bun test` run on any other Bun fails before a
test runs. See [Test runtime](./checks.md#test-runtime).

## Start the app

```sh
mise exec -- bun run dev
```

This is the only way to start the dev servers. It runs
[`tools/dev.ts`](../../../tools/dev.ts), which starts each app with an Nx `dev`
target through [portless](https://github.com/vercel-labs/portless). Portless
gives each app a stable name in place of a port:

| App           | Command                                           | URL                                    |
| ------------- | ------------------------------------------------- | -------------------------------------- |
| `apps/web`    | `vite`                                            | `https://clutch.localhost:1355`        |
| `apps/native` | `bun lib/dev.mjs`                                 | `https://native.clutch.localhost:1355` |
| `apps/api`    | `env APP_ENV=development bun --watch src/main.ts` | `https://api.clutch.localhost:1355`    |

The name comes from the root `package.json` name. Each app gets `<app>.<name>`. In a linked Git worktree,
portless puts the branch name in front, so two checkouts never collide.

The API stores its SQLite database in `apps/api/.data/app.sqlite`, so it needs
no external database server. It runs the migrations before it takes a request.
The web app proxies `/sync`, `/mcp` and `/api/auth` to the API, so the browser
has one origin. Delete `apps/api/.data/` to start from an empty database.

## One copy of each server

The dev command never starts a second copy of a server:

1. It asks portless for the URL of each app.
2. It sends each app a health request through the portless proxy. The API
   answers `/health`, and the web app answers `/`.
3. It uses each server that answers again, and prints `reused`.
4. It starts each missing app, and waits until the app answers. Then it prints
   `started`.
5. When every server already runs, it prints the URLs and exits.

A lock file, `.data/dev.lock`, holds a second run until the first one has
started its servers. The second run then finds them and uses them again.

`mise exec -- bun run dev --check` prints `up` or `down` for each app. It exits
1 when an app is down.

`mise exec -- bun run dev --stop` stops the servers that a dev run in this
checkout started, and no others. While a run starts servers, it keeps
`.data/dev-run.json` with the process ids from every run, including servers reused by a partial restart. `--stop` checks
each process's command line before it signals it, so a reused process id is
never hit. It records app descendants after startup and retains their identities
when a Portless supervisor crashes, so stop also removes orphaned apps. It asks each owned server to stop, then kills any left after 10 seconds.
`clutch worktree rm` runs it before it removes a checkout. See
[Worktrees](./worktrees.md).

An agent hook refuses commands that start a server directly: `vite`,
`bun --watch`, an Nx `dev` target, `portless run`, `expo start`.
Its message points to the dev command. See
[agent hooks](../harness-engineering.md#agent-hooks). The same hook refuses
commands that start a simulator or make a native build. See
[native builds and devices](./native.md).

## Local certificates

Portless serves HTTPS on port 1355 and generates a local CA. The dev command
does not install it in the system trust store. To open local URLs without a
browser warning, run `mise exec -- bunx portless trust` once as a person.
Agents do not change system trust. To check a URL from a terminal without
installing the CA, use `curl --cacert ~/.portless/ca.pem <local URL>`.

If an older shared proxy is still running HTTP, dev does not restart it.
When no checkout needs it, stop that proxy with
`mise exec -- bunx portless proxy stop` and run dev again. Rebase older branches first. Their dev command probes over HTTP and times out against HTTPS.

<!-- kickoff: How to start each other app and local service, with the command and the URL. -->

A start command for each other app or service must be safe to run again, in
the same way. Add it as an Nx `dev` target, so the dev command starts it.

The workflow also exposes status, logs and stop for this task's stack. A stop
never shuts down another task. Document process ownership and restart behavior
so a replacement session can restore the same review environment.

UI checks use the real browser or native app. They never read a rendered
string in place of the interface. Follow [verification setup](./verification.md)
for platform access and criterion evidence.

## Configuration

<!-- kickoff: Configuration: where each secret lives, the example file to copy, and which values a fresh clone needs. -->

## Tailnet access

When Tailscale is installed, connected and has HTTPS certificates enabled,
portless shares each new dev server privately through Tailscale Serve. Dev prints
each app's local URL and its tailnet URL. `dev --check` shows both too. Open
the printed HTTPS URL (including its port) on a phone or another machine
connected to the same tailnet. Tailnet URLs don't need the local portless CA.
Every tailnet peer can reach Vite and the development API, which accepts
development actor headers when there is no signed-in session.

When sharing is unavailable, dev says why and starts local servers only.
Set `PORTLESS_TAILSCALE=0` before starting dev to opt out. A reused server
keeps its existing sharing setting until it is stopped and started again.
Portless removes its Serve rules on normal exit. If cleanup is interrupted,
Clutch removes recorded rules only when they still point to the same local
app port. A person can remove a stale rule from the old dev command after
checking its owner.

### Sweep deleted checkouts

Run `mise exec -- bun run dev --sweep` from any checkout of the repository
after deleting worktrees outside Clutch. Dev runs retain an ownership receipt
in the common Git directory. The sweep removes only matching portless routes
and matching Serve rules for missing checkouts. It leaves existing checkouts
and foreign routes alone and does not start servers.
