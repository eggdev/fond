# Local CI

Local CI is one service for one machine. It runs the CI jobs of each watched
repository in containers, and posts one commit status for each job. It does not
use GitHub Actions, and a watched repository needs no change.

## GitHub Actions runner pool

`local-ci runners` supplies temporary GitHub Actions runners. It reads
`~/.config/local-ci/runners.yaml` and runs separately from `local-ci serve`.

- `max_slots` limits the containers shared by all repositories. The pool
  checks up to six GitHub run or job lists at a time, then fills the open
  slots together. It takes pushes first, then the oldest jobs in each group.
- `poll_seconds` sets the interval between the starts of queue checks. A
  runner exit wakes the pool early. Exits within two seconds of the previous
  check share a refresh. A full pool makes no queue requests.
- After a registration error or a failed runner process, the pool waits two
  polling intervals (at least ten seconds) before launching for that
  repository again. Other repositories can still use the slots.
- GitHub picks a matching job after the runner connects. Use the job's
  `runner_name` to match its start to the launch log. The logged `job=` is
  the queued job that prompted the launch and may differ from the assignment.

## How the local service works

Every `poll_seconds`, the service lists the open pull requests of each watched
repository. It runs a pull request only when the head branch is in the watched
repository and the author is in `authors`. A fork never runs. For each new head
commit, it runs each job in `checks`: for Clutch, none by default. GitHub
Actions runs the CI checks of a PR and of each push to the default branch, and
the service runs those jobs only for a `local-ci test` request of the Sprig
promoter; see [Push mode](#push-mode). The job definition is the one in
`.github/workflows/` at that commit, and [act](https://github.com/nektos/act) runs it.
The status `context` is the job name. A newer pull request head cancels the jobs of the older one, running or waiting; a waiting job leaves the queue without taking a slot.
A run on a default-branch commit or for a `local-ci test` request is never cancelled; see [Push mode](#push-mode).
The service calls GitHub with its user's `gh` login. A job gets that token, or the one in `job_token_file`.

Each job runs in a new container of [`image/Dockerfile`](./image/Dockerfile).
Jobs that use `services:`, `container:`, `docker://` actions or `docker` commands run with their own inner Docker daemon.
Other jobs (`validate`, `journeys`, `commits`, `secrets`) run directly inside the ephemeral container without `--privileged`, skipping DinD startup and image streaming. act copies the checkout into such a job's workspace, so it gets no `--bind`, which would skip that copy. The copy drops empty folders, so the checkout keeps one loose ref, `refs/local-ci/checkout`, and its `.git/refs` stays a folder that git finds.
Per-repository sticky caches under `~/.cache/local-ci/sticky/<owner>__<repo>/` persist Bun, Mise, Playwright, Nx, Dafny and proof receipts across runs.
Set `cache_mode` to `read-write` (default), `read-only-pr` (only default-branch pushes write host caches; PRs copy from read-only mounts) or `off`.
Its cores and memory bind everything the job starts. The job reads a new clone of
the exact commit. It gets only the secrets that its definition names. A secret
that the service cannot read gives an `error` status that names it. The
container, its volume and the clone go away when the job ends.

## Install or update

```sh
docker build -t local-ci-job:1 apps/local-ci/image
bun build --compile apps/local-ci/src/main.ts --outfile ~/.local/share/local-ci/local-ci
cp apps/local-ci/local-ci.service ~/.config/systemd/user/
systemctl --user daemon-reload && systemctl --user enable local-ci && systemctl --user restart local-ci
```

## Configure

`~/.config/local-ci/config.yaml` names the repositories and the limits:

```yaml
max_jobs: 3
defaults: { cpus: 4, memory: 12g, timeout_minutes: 60 }
action_overrides: { actions/upload-artifact: ea165f8d65b6e75b540449e92b4886f43607fa02 }
repos:
  eggdev/clutch:
    checks: []
    main: { checks: [validate, journeys, secrets, commits, sast], push: false }
    authors: [eggdev, 'eggdev-clutch-bot[bot]']
    limits: { journeys: { cpus: 6 } }
    op_environment: clutch-ci
    vars: { NEON_PROJECT_ID: example }
```

Each of the `max_jobs` slots owns an equal share of the machine's cores, and a job gets `cpus` of them.
`timeout_minutes` is the most that a job can ask for. `action_overrides` names the commit to
run for an action that act cannot run as pinned.

`op_environment` names the 1Password Environment that holds the secrets of a repository. The `op`
CLI reads it with the repository's service account token, in
`~/.config/local-ci/secrets/<owner>__<repo>.op-token`, with mode 600. The `.env` file next to it
holds `NAME=value` lines for what the Environment lacks. `NAME=` means that the secret is empty on purpose.

## Push mode

`main.checks` opts a repository into default-branch checks. On the first poll,
and whenever GitHub's default branch moves, the service runs those jobs with
`act push` on that head and posts their statuses on that commit. The branch need
not be named `main`. The event supplies `ref`, `after` and repository metadata.
Only workflows accepting `push` supply these jobs. PR checks continue to use
`act pull_request`. Both modes share job limits, slots, secrets and logs.

`main.push: false` keeps `main.checks` for test requests and runs nothing when
the default branch moves, for a repository whose pushes GitHub Actions checks.

A newer default-branch head never cancels a main run. Each repository has at
most one main run in flight. When the branch moves during that run, the new
head waits (the log says `coalesced`). When the run ends, the next poll starts
the head of that moment and skips the heads that waited (the log names them).
Polling observes the latest head, so it can also coalesce commits between polls.
The state file keeps the commit of the current main run as `<owner>/<repo>#main`.
After a restart, the service first finishes the jobs of that run that had not
ended, then moves to the newest head. Completed checks survive restarts. A commit and job shared by PR and main
run once, with one log and status; the first observed event supplies the job
plan. Infrastructure errors retry on the next poll. Final status delivery is persisted
before posting; failed GitHub posts retry with exponential backoff (up to five
minutes), across service restarts, without rerunning the completed job.
Use `<owner>/<repo>#main` with `rerun` to retry default-branch checks, regardless
of the actual branch name. Omit `main` from config to disable push checks.

A free slot goes to a waiting test-request job first, then to a main job, then
to a pull request job. Sprig waits on the main run to verify each landing, so
the main run never queues behind a backlog of pull requests. Among pull request
jobs, a PR whose base is the default branch (the bottom of a stack) goes before
a PR stacked above it, then the job that waited longest.

### Test a default-branch commit

```sh
~/.local/share/local-ci/local-ci test <owner>/<repo> <sha> [job...]
```

The command checks that `<sha>` is a full 40-character commit id and leaves a
request in `~/.local/state/local-ci/test/`. At its next poll, the service
refuses the request when the repository has no `main.checks`, a named job is not
in them, or the commit is not in the default branch's history. Otherwise it runs
the named jobs, or every main check, with `act push` at that commit, and posts
their statuses on that commit with the same contexts as main runs. A request
runs its jobs again even when they have a result at that commit, such as a red
main head, so it can tell a flaky failure from a real one. Test jobs
take normal slots, queue ahead of every other waiting job, and do not count as
the repository's main run. The request file stays until its jobs end, so a
restart picks it up again without repeating finished jobs. An accepted request
file ends in `.accepted`. The log says
`test request queued`, `refused`, `started` and `finished`.

## Add a repository

Run the installed binary with the repository name:

```sh
~/.local/share/local-ci/local-ci add <owner>/<repo>
```

The command sets PR `checks` to `[]`, and adds `validate`, `journeys`,
secrets, commits and sast to default-branch checks with `push: false`, so only
test requests run them. The current `gh` user is the author allowlist. It creates empty `.env` and `.op-token` files with mode
600 if missing, prints the block and the service-restart command, and never
writes credentials or restarts the service. An existing repository block is
printed without changing any files. Extend the author list and optional
limits or environment settings in config as needed. Keep GitHub Actions
execution disabled; local act reads the workflow definitions.

The service user's `gh` login needs access to read the repository and post
commit statuses. `job_token_file`, when configured, supplies the job's GitHub
token and needs the permissions used by its jobs.

Fill `~/.config/local-ci/secrets/<owner>__<repo>.env` with
`NAME=value` secrets referenced by the jobs. With `op_environment`, place the
repository's 1Password service account token in the neighboring `.op-token`
file, also mode 600. Omit the environment setting if the project uses only the
secrets file. Never commit either file. A referenced but absent secret stops
the job before it starts; an intentionally empty alternative uses `NAME=`.

After saving config, run `systemctl --user restart local-ci`. Inspect
`journalctl --user -u local-ci` for queued PR and push checks, then the commit's
job logs for results. Configuration is loaded on service startup.

## Operate

- Service state and log: `systemctl --user status local-ci` and `journalctl --user -u local-ci`.
- Job logs and artifacts, kept for `log_days` days: `~/.local/state/local-ci/logs/<owner>__<repo>/<commit>/`.
- Run a check again: `~/.local/share/local-ci/local-ci rerun <owner>/<repo>#<number> [job]`.
- Test one default-branch commit, such as for a bisect: `~/.local/share/local-ci/local-ci test <owner>/<repo> <sha> [job...]`.
