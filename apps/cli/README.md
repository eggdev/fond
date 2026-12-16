# Clutch CLI

Installs this template into an existing project. The CLI checks the project,
switches its checkout to a new branch `template/install` from the default
branch, copies the files that [`clutch.files.yaml`](../../clutch.files.yaml)
names, and writes `.template-install/manifest.json`. The kickoff skill then works
through the manifest with the owner in their chosen agent interface. The
installer does not launch an agent by default.

The CLI copies from the last commit of this clone. Commit template changes
before you install them.

Agents find every repeatable command, `clutch` and `bun run pr`, by stage in
the [command index](../../.agents/skills/deliver/references/commands.md).

## Run it

From the root of the project that gets the template, run the CLI from your
clone of the template:

```sh
bun <template clone>/apps/cli/src/main.ts
```

The CLI refuses a folder that is not a git repository, a repository with
uncommitted changes, and a repository with no `package.json`.

After installation, open the project in any agent. Run `$kickoff` or
`/kickoff`, or ask the agent to follow `.agents/skills/kickoff/SKILL.md`. The
skill reads the manifest and runs the survey, the interview and the migration
in that session. To resume, open the project again. When the checkout is on
another branch, the CLI and the skill switch back to `template/install`. The
default branch does not change until you merge the install branch.

Use `--yes` to accept installation without a terminal confirmation, including
when an agent runs the installer. It does not approve product decisions.
To opt into the CLI-driven stages instead, pass `--agent claude` or
`--agent codex`. This requires that CLI on PATH and launches its terminal
interview. A saved provider preference never enables this mode implicitly.

## Files the project already has

Install reads `clutch.files.yaml`. A file that the project already has with
other content needs a decision before install changes anything:

- A `managed` file: keep the project copy, or take the Clutch copy.
- A `seed` file: keep, take, or merge. Merge writes both copies with conflict
  markers, and the manifest lists the file under `markers`.

In a terminal, install asks. Otherwise it lists the files and stops. Run it
again with `--keep <file>`, `--take <file>` or `--merge <file>` for each one.

## Project upgrades

Teams upgrade their projects manually. Compare the relevant Clutch changes,
port them on a project branch, and run the project's verification before merging.
Use setup-verification to author or maintain the project's own verification skill.

### Audit a project before changing its design

```sh
clutch design audit
clutch design audit --root /path/to/project --json
```

This read-only scan reports project declarations, candidate conflicts with
source locations and remedies, test references and coverage gaps. Success
means the scan completed. Review the evidence before editing or declaring
conformance. See [design adoption](../../docs/contributing/design-adoption.md).

## Issues

`clutch issues` reads the tracker in `.clutch/issues/`. Each issue is one
Markdown file with a frontmatter block. See `.clutch/README.md` for the fields.

The `clutch` script runs [`tools/clutch.ts`](../../tools/clutch.ts). In Clutch,
that runs this source. A project has no `apps/cli/`, so it runs the `clutch`
binary from the latest
[GitHub release](../../docs/contributing/setup/releases.md#the-clutch-binary),
which mise installs. `clutch --version` prints its release.

- `doctor` in the binary uses the capability registry built into it, the one
  of its release.
- `init` in the binary reads the latest Clutch release from a bare clone of
  `eggdev/clutch`, kept in `$XDG_CACHE_HOME/clutch` or `~/.cache/clutch`.
- `install` still runs from a Clutch clone, as [Run it](#run-it) shows. The
  binary says so.

```sh
mise exec -- bun run clutch issues
mise exec -- bun run clutch issues next --stack
mise exec -- bun run clutch issues set CL-003 review --pr <url>
mise exec -- bun run clutch issues new --phase P1 --title 'Add x' --range CL-118..CL-120
mise exec -- bun run clutch issues --write
mise exec -- bun run clutch issues --check
```

- `next` prints the first `todo` issue for an agent whose dependencies are
  done. `factory.intake.tracker` in `clutch.yaml` can name other ready
  states. With `--stack`, a dependency in review also counts, up to 3 stacked
  PRs. A `later` issue never comes next.
- `set` changes the frontmatter of one issue. It leaves `.clutch/TRACKER.md`
  alone: each release, `bun run release`, regenerates it on the default branch,
  so a pull request never commits it.
- `new` fetches origin and writes a `todo` issue with the next free id. That
  id is one above the highest id in the phase's range, or in `--range`, across
  the working tree, each local branch and each `origin/*` branch. See
  `.clutch/README.md#commands`.
- `--write` renders `.clutch/TRACKER.md` in the format that `format-check`
  expects. Each release, `bun run release`, runs it on the default branch. Never edit that
  file by hand, and never commit it in a pull request.
- `--check` exits 1 when an issue file has a bad value. The message names the
  file and the field. `--check --fresh` also exits 2 when
  `.clutch/TRACKER.md` does not match the issue files.
- `--json` prints the issues and the errors as JSON.

## Checks

`clutch checks --changed [--base <ref>]` runs the project's
`tools/validate.ts --changed`: the validate targets of the affected Nx
projects, and the root checks. See
[only what changed](../../docs/contributing/setup/checks.md#only-what-changed).
It exits with the check's own code.

## Factory

`clutch factory --check [--root DIR] [--json]` checks the project's factory
tree: its agents, automations, runners, scorers and models. Each problem names
the file, the key and the reason, and the command exits 1. A project with no
tree at the default `factory/` passes with a notice. A root that `--root` or
`factory.root` names must be a folder, or the check fails. `validate` runs it
as `check-factory`.

```sh
mise exec -- bun run clutch factory --check
mise exec -- bun run clutch factory --check --root ../c-suite --json
mise exec -- bun run clutch factory --write-schemas apps/cli/schemas/factory
```

- The tree root is `factory.root` in `clutch.yaml`, or `factory/` without it.
  `--root DIR` checks the tree at `DIR`, from the current folder.
- Without `--root`, the check also compares the "Ready for the factory"
  section of `.clutch/README.md` with `factory.intake` in `clutch.yaml`. See
  [factory as code](../../docs/contributing/capabilities/factory-as-code.md#ready-for-the-factory).
- An agent's `reads` paths start at the project root: the git repository that
  holds the current folder. Each one must exist, and the prompt must link it.
- `--json` prints the root, the count of each kind and the problems.
- `--write-schemas DIR` writes a JSON Schema file for each kind into `DIR`.
- The [factory tree](../../docs/contributing/architecture/factory-tree.md)
  page names each path and each key.

## Bench

For fresh projects, see the [kickoff benchmark](https://github.com/eggdev/clutch/blob/main/product-benchmarks/kickoff/README.md) in the Clutch source tree.

For a blind comparison of product decisions or rendered UI, use the
[product benchmark skill](../../.agents/skills/product-benchmark/SKILL.md).

`clutch bench <name>` runs the suite in `benchmarks/<name>/benchmark.md` of
the factory tree. It runs each task with each config, one pair at a time, and
prints pass or fail, time, changed lines and turns for each pair. Then it
prints the passes, time and lines of each config.

```sh
mise exec -- bun run clutch bench implement-models
mise exec -- bun run clutch bench implement-models --task cl-116-release-changeset --config sonnet
mise exec -- bun run clutch bench implement-models --json
```

For each pair, the command does these steps:

1. It clones the task's `commit` alone into a new folder in the temp folder.
   The clone has no remote and no later history, so the agent cannot push or
   read the answer.
2. It runs the `setup` commands of the agent's runner in the clone, then the
   `worktree.setup` commands from the clone's own `clutch.yaml`.
3. It runs the agent's model with the agent's prompt, the rules of a
   benchmark run and the text of the task's `issue`. The run stops after 20
   minutes or 80 turns.
4. It counts the lines that differ from `commit`, then runs the task's
   `check` in the clone. Exit 0 passes. `$CLUTCH_BENCH_REPO` holds the path of
   the repository, so a check can fetch test files that the agent never saw.
5. It removes the clone, also after a failure, a timeout or Ctrl-C.

- A run of the whole suite writes
  `benchmarks/<name>/results/<date>-<short sha>.json`, from the commit that
  ran it. Commit that file. `--task NAME` and `--config NAME` pick some pairs,
  and such a run writes no file. Each flag can repeat.
- `--json` prints the result as JSON, and the progress goes to stderr.
- The exit of each pair is `done`, `turns` (the turn limit), `timeout`,
  `error` (the agent failed) or `setup` (the clone or the setup failed). The
  check alone decides pass or fail.
- The log of each pair stays in a `clutch-bench-<name>-logs-*` folder in the
  temp folder. The command prints its path.
- Only `claude` models run today. A run uses `claude --print` on the plan that
  the CLI is signed in to. The command removes `ANTHROPIC_API_KEY` from the
  agent's environment, so a run never bills per token. The agent may edit
  files, run `bun` and `mise exec -- bun`, read files with `git`, and run
  `git add` and `git commit`. It may not run `gh`, `git push` or
  `bun run pr`, and the clone has no remote to push to.
- The [factory tree](../../docs/contributing/architecture/factory-tree.md#benchmarkmd)
  page names the keys of `benchmark.md`.

## Score

`clutch score <scorer> --pr <number>` judges one pull request with a scorer
of the factory tree. The scorer's `judge` is a model in `models.yaml`. The
command sends the judge prompt, the labels and the pull request to the model's
`base_url`, an OpenAI-compatible server. The model returns 1 label and 1
reason. The score is the label's score. The pull request passes when its score
is the `passingScore` or more.

```sh
mise exec -- bun run clutch score acceptance-criteria --pr 203
mise exec -- bun run clutch score acceptance-criteria --pr 203 --json --post
mise exec -- bun run clutch score task-compliance --pr 203 --root ../c-suite
```

- The prompt holds the title, the description, the list of changed files and
  the diff. It also holds the `.clutch/issues` file at the head commit, when
  the title or the branch names an issue id, such as `CL-426`. A part that is
  too long is cut, and the prompt says so. The budget fits a model with a
  32,768-token context.
- The command reads the pull request with `gh api` GET requests. `--repo
  OWNER/NAME` reads another repository. The default is the `origin` remote.
- The tree root is `factory.root` in `clutch.yaml`, or `factory/`. `--root DIR`
  reads the tree at `DIR`, so a project can run a scorer of another tree. The
  whole tree must pass `clutch factory --check`.
- A person's judge, or a model without `base_url`, cannot score. The command
  sends no API key, so it calls only a server that needs no key.
- When a reply has no valid label, the command asks the model 1 more time.
- `--post` adds the score as a PR comment, which starts with the marker
  `<!-- clutch-score:<scorer>:<label>:<score>:<head sha> -->`. A second run on
  the same head edits that comment.
- `--sample` scores the pull request only when it falls in the scorer's
  `samplingRate`. A hash of the scorer, the repository and the number makes
  the choice, so each sweep picks the same pull requests.
- `--json` prints the score, the reason, the seconds of the call and each cut.
- The command exits 0 with a score, also with a score that fails, and 0 when
  `--sample` skips the pull request. It exits 1 when it cannot score.

## Verify

`clutch verify post --pr <number> <png>...` shows the screenshots of a verify
run on a pull request. The `verify` agent in
[`factory/agents/verify/agent.md`](../../factory/agents/verify/agent.md)
drives the app, then calls it.

```sh
mise exec -- bun run clutch verify post --pr 212 /tmp/verify-212/mobile.png /tmp/verify-212/desktop.png
mise exec -- bun run clutch verify post --pr 212 --head <sha> --note "The home screen loads." --json /tmp/verify-212/mobile.png
```

- GitHub has no API that attaches an image to a comment. So the command
  commits each PNG to the orphan branch `verify-shots`, at
  `<pr>/<head sha>/<name>.png`, and links it by its
  `https://github.com/<owner>/<repo>/blob/<commit>/<path>?raw=true` URL. The
  default branch never holds a screenshot. The name is the file name without
  `.png`.
- It commits with the Git data API through `gh api`. It does not touch the
  local checkout, so no Git hook runs. When another run moves the branch
  first, it commits again on the new tip, up to 3 times.
- A PR has one verify comment. It starts with the marker
  `<!-- clutch-verify:<head sha> -->` and names the head commit. A second run
  edits that comment, and the marker then names the new head.
- `--head SHA` is the commit that verify drove. When the PR head is another
  commit, the command posts nothing and exits 1.
- `--note TEXT` adds what verify drove and saw. `--repo OWNER/NAME` posts on
  another repository. The default is the `origin` remote.
- Each file must be a PNG of at most 10 MB. In a private repository, only a
  reader with access sees the screenshots.
- The command exits 0 when the comment is up, and 1 on any failure.

## Agent

`clutch agent` runs the 5 stage agents of a lane run: `triage`, `spec`,
`implement`, `review` and `verify`. Each one is
`factory/agents/<name>/agent.md` in the factory tree.
[Stage agents](../../docs/contributing/stage-agents.md) is the hand-off
contract between them.

```sh
mise exec -- bun run clutch agent prompt implement --issue CL-314
mise exec -- bun run clutch agent run review --issue CL-314 --pr 214
mise exec -- bun run clutch agent mark spec --issue CL-314 --note "Verdict: ready."
mise exec -- bun run clutch agent mark review --pr 214 --note-file /tmp/review-214.md
```

- `prompt` prints the agent's body, then the issue file of `--issue` and the
  title, URL, branches, head and body of `--pr`. It reads the PR with one
  `gh api` call.
- `run` sends the same prompt on stdin to the agent's harness, with the
  agent's model: `claude -p --model <id> --permission-mode auto`, or
  `codex exec -m <id> --sandbox workspace-write` with network access and the
  Git common folder writable. It runs in the project root and exits with the
  harness's code. A `qwen` agent fails with a clear message: print its prompt
  and run it by hand.
- Both refuse an agent whose file or `models.yaml` breaks the factory check.
- `mark <stage>` posts one PR comment that starts with
  `<!-- clutch-stage:<stage>:<head sha> -->`, then the note of `--note` or
  `--note-file`. A second mark with the same stage and head edits that
  comment. `--head` defaults to the PR's head.
- `mark` with `--issue` and no `--pr` saves the marker in
  `<git common folder>/clutch-stages/<id>.json`, for a stage that runs before
  the PR exists. It replaces a saved marker of the same stage. The first mark
  with both `--pr` and `--issue` posts the saved
  markers first, then its own, and deletes the file.
- `--root DIR` names the factory tree. The default is `factory.root` in
  `clutch.yaml`, else `factory`. `--repo OWNER/NAME` reads another
  repository. The default is the `origin` remote.

## Worktree

`clutch worktree` makes a separate checkout for one task, so several agents or
people work in one repository at once. It uses plain git worktrees. Each
checkout has its own `node_modules`, its own `.data` folder with its own
PGlite database, and its own dev server names.

```sh
mise exec -- bun run clutch worktree new cart-total --issue CL-201
mise exec -- bun run clutch worktree new smoke --runner spark --check --json
mise exec -- bun run clutch worktree list
mise exec -- bun run clutch worktree rm cart-total
mise exec -- bun run clutch worktree prune --dry-run
```

- `new <slug>` fetches the base, then makes the branch and its checkout in
  `<root>/<slug>`. The branch is `clutch/cl-NNN-<slug>` with `--issue`, or
  `clutch/<slug>` without it. `--base` defaults to the remote default branch,
  such as `origin/main`. A failed fetch only warns, so the command works
  offline.
- It copies each `worktree.copy` file that exists, such as `.env.local`, from
  the main checkout. Then it runs each `worktree.setup` command in the new
  checkout. With `--issue`, it sets the issue to `in_progress` there.
- The setup and the check come from the `clutch.yaml` of the new checkout, so
  they match its code. The root and the copied files come from the main
  checkout, because the command needs them before it makes the new checkout.
- `--runner <name>` reads `runners/<name>.yaml` in the new checkout's factory
  tree. It runs the runner's `setup` before `worktree.setup`. A runner that is
  missing, breaks its schema, or has `workspace: main_checkout` stops the
  command, and the new checkout is removed, because nothing ran in it.
- `--check` runs `worktree.check` after the setup, and exits with its exit
  code. A failed check keeps the checkout, so a person can look.
- It prints the path, the branch, and the dev server names from
  `bun run dev --check` when the project has a `dev` script.
- `--json` prints one line on stdout:
  `{"path":…,"branch":…,"runner":…,"check":{"command":…,"exitCode":…,"passed":…}}`.
  `runner` and `check` are null without their flags. The log and the output of
  each command go to stderr. When the setup fails, the command exits 1 and
  prints no JSON line.
- `list [--json]` shows each checkout with its branch, its dirty state, the
  issue in its branch name, and its PR when `gh` is signed in.
- The `worktree` block of `clutch.yaml` sets `root`, `copy`, `setup` and
  `check`. Without it, the checkouts go in `../<repo>.worktrees`, nothing is
  copied, and the setup is `mise trust --quiet` then
  `mise exec -- bun install`. mise refuses a config file in a new folder until
  it is trusted, and the install also installs the git hooks. The check is
  `mise exec -- bun run validate` when `check` is not set.
- `rm <slug> [--force] [--base REF]` refuses a checkout with uncommitted
  changes, or with commits that neither the base nor a remote branch holds.
  `--force` removes it anyway. It first stops that checkout's dev servers with
  `bun run dev --stop`, and only when a dev run there left
  `.data/dev-run.json`. Then it removes the checkout. It deletes the branch
  only when the branch is merged into the base.
- `prune [--dry-run] [--base REF]` removes each checkout whose PR is merged
  or closed, wherever the checkout lives, so the checkouts that other tools
  make go too. It asks `gh` for the PR, so a squash merge counts. It also
  removes a checkout with no finished PR, a detached one included, when
  merging its HEAD into the base would change nothing and its HEAD, index
  and reflog have not changed for 24 hours. That covers a lane that an
  integration PR merged, a review checkout of a merged PR, and a copy of a
  branch from before a rebase. The wait keeps a checkout that a task just
  started, which has no changes of its own yet. It keeps the main checkout,
  the one it runs in, one with an open PR, and one with uncommitted changes.
  It also keeps one with changes the base lacks and with commits its PR lacks.
  Like `rm`, it stops the dev servers first. It deletes the branch of a
  merged PR and of a checkout whose changes are all in the base, and keeps
  the branch of a closed PR. It prints a line for each checkout and exits 1
  when a removal fails. Run it on a schedule to clear finished checkouts
  without anyone asking.
- Run it from the main checkout or from a task checkout. Both use the main
  checkout's settings.
- The commands call a backend interface (`worktree/backend.ts`). Git is the
  only backend.

## Friction

`clutch friction` records what slowed a task down, so the weekly gardening pass
can turn repeated friction into a doc, a check or a tool fix. `AGENTS.md` asks
for an entry for any friction that cost more than 5 minutes.

```sh
mise exec -- bun run clutch friction add "pr open hid the hook output" --issue CL-306 --kind tooling
mise exec -- bun run clutch friction list --since 7d
```

- `add "<text>"` appends one JSON line to `.clutch/friction.jsonl` in the
  current checkout: `{at, issue, kind, text, branch}`. `at` is the time, and it
  names the entry, so gardening removes a handled entry by its `at`. `--kind` is
  `tooling` (the default), `docs`, `check`, `flake` or `ux`. A `ux` entry is a
  defect seen on screen: copy, a state, layout, motion or accessibility.
- `list [--since 7d] [--json]` prints the entries, oldest first. `--since` takes
  days or hours, such as `7d` or `12h`. A line that is not a valid entry fails
  with its line number.
- `--file <path>` reads or writes another file, for tests.

## Labels

`clutch labels` prints the labels of a change. `kind/<type>` comes from the
conventional type of `--title`. `area/<part>` comes from each changed file:
a file in a workspace package from the root `package.json` gets the package
folder's name, such as `area/cli` for `apps/cli/`. Any other file gets its
top folder without a leading dot, such as `area/docs` or `area/github`, and a
file at the root gets `area/root`.

```sh
mise exec -- bun run clutch labels --title "fix(cli): keep the value"
mise exec -- bun run clutch labels --base origin/main --head HEAD --title "docs: x" --json
```

It also gives `size/S` (up to 100 changed lines), `size/M` (300), `size/L`
(800) or `size/XL`. Lockfiles, snapshots, `.clutch/` and the globs in
`pr_size.exclude` do not count. Above `pr_size.warn` (300 by default) it
prints a warning, and it never fails a PR.

`--json` adds the color and description of each label, the label prefixes
that the command owns, and the person labels `one-way-door`, `revert` and
`drill`, which `pr open` creates so a person can add them. See
[labels](../../docs/contributing/agent-review.md#labels).

## Ratchets

A ratchet counts the old violations of one rule for each file. The counts may
only go down. See decision 0001 (CL-301).

```sh
mise exec -- bun run clutch ratchet add no-double-cast --pattern '\bas (unknown as|any\b)' --files '{apps,packages,features,tools}/**/*.{ts,tsx,mts}'
mise exec -- bun run clutch ratchet check
mise exec -- bun run clutch ratchet update
```

- `add` writes the ratchet to `.clutch/ratchets.json` with today's counts.
  `--command` instead of `--pattern` reads `path:count` lines.
- `check` exits 1 when a count goes up, against the baseline or against the
  merge base for a file that the change touches. It exits 2 when a count went
  down and the baseline did not. The merge base is `--base`, then
  `CHECK_BASE`, then the remote default branch.
- `update` lowers the baseline to today's counts, and refuses a raise.

## Risk

`clutch risk` gives a change a risk tier from the paths it touches: `low`,
`medium`, `high` or `one-way-door`. The rules live in `.clutch/risk.yaml`, a
guardrail file.

```sh
mise exec -- bun run clutch risk
mise exec -- bun run clutch risk --base origin/main --head HEAD --json
```

- The change is every file that differs between the merge base of `--base`
  and `--head`. `--base` defaults to the remote default branch and `--head`
  to `HEAD`. A rename counts both paths.
- Each file gets the highest tier of the rules whose `paths` globs match it.
  A file that matches a rule's `except` glob does not match that rule. A file
  that no rule matches gets the `unmatched` tier. The change gets the highest
  tier of its files, and a change with no files is `low`.
- A rule with `guardrails: tools/guardrail-files.json` adds every pattern in
  that list to its paths, so the two cannot drift.
- A rule with `journeys` holds nothing once each named journey exists on the
  default branch. `tools/codeowners.ts` then leaves it out of CODEOWNERS too.
- A rule with `lines` matches a file only when one of its added or removed
  lines matches one of those regular expressions, in upper or lower case. `tools/codeowners.ts` leaves
  such a rule out of CODEOWNERS, which cannot express it.
- On the template's starter base, kickoff's first pull request carries the
  strip. The starter base is the root commit of a full clone, with
  `KICKOFF.md` and no install manifest (`starterAt` in
  `tools/kickoff-strip.ts`). There, `clutch risk` reads `strip:` from the
  base's `clutch.files.yaml`, through `starterRemovals` in
  `tools/kickoff-removals.ts`. A file that the change deletes and that
  `strip.remove` or `strip.empty` names gets the tier `low`, with the pattern
  `kickoff strip`. The `clutch.yaml` lines that `strip.config.drop` removes
  match no `lines` rule. Anything the change adds or edits keeps its normal
  tier, such as an edited `.gitleaksignore` or a new owner login. On any
  other base the exemption does not apply.
- The rules and the CLI come from the working tree, so run it from the base
  branch when a pull request must not lower its own tier. No job writes the
  tier to the pull request as a `risk/` label.
- `--json` prints the tier and each file with its tier and the pattern that
  set it. Text output prints the tier and the files at that tier.

Clutch's own rules follow
[decision record 0002](../../docs/contributing/decisions/0002-merge-most-prs-with-no-human.md):
80% of PRs merge with no human, and a rule tightens only on evidence.
`one-way-door` holds only what cannot be paid back:

- Credentials: secret scanning and the MCP configs. A workflow line that gives
  a grant: a write permission, an environment, a secret or a privileged
  trigger. The `owner:` line of `clutch.yaml`, whose approval lifts each hold
  that waits for the owner.
- Auth (`packages/access`, `packages/identity` and any `auth` folder), until
  its journeys exist.
- A migration whose SQL can lose data.
- A billing rule and an infra, deploy and secrets rule, both empty until a
  project names its paths.

The merge judge also holds a major change and a contract break for the owner,
whatever the tier. The merge gate, project intent, the decision records and
the policy docs merge as any other change. See
[decision record 0005](../../docs/contributing/decisions/0005-the-owner-signs-off-what-cannot-be-paid-back.md).

Docs, tests, changesets and tracker files are `low`. Every other path is
`medium`: product code, skills, check scripts, lint config, workflows, the code
and rules of the merge gate, and the rest of `clutch.yaml`. The merge judge
holds a change that weakens a journey or a budget for the owner, whatever its
tier.

## clutch.yaml

Each repository that uses Clutch has a `clutch.yaml` at its root. It names the
Clutch repository and records the state of each capability. A repository without
the file has not adopted Clutch. A project never pins a Clutch commit: it
follows the latest Clutch release.

```yaml
schemaVersion: 1
project: shop # a short name for reports
template:
  repo: eggdev/clutch # the template repository
capabilities: # keys are capability ids from the registry
  root_agents_md: adopted # the short form
  codeql_sast:
    status: waived # adopted, waived or n/a
    reason: Lands in CL-102. # required for waived and n/a
    issue: CL-102 # optional: the waiver ends when this issue is done
    until: 2027-01-31 # optional: after this date, the waiver fails the check
worktree: # optional
  root: ../shop.worktrees
  copy: [.env.local]
  setup: ['mise exec -- bun install']
automerge: # optional
  mode: dry-run # off (the default), dry-run or on
  step: low # bots (the default), low or medium: how far auto-merge reaches
  owner: eggdev # optional: the login whose reactions grade the dry-run verdicts
sprig: # optional
  land: medium # off (the default), low or medium: the highest risk tier that bun run pr land pushes to main
  verified: verified # the default: the branch that the promoter moves to the newest verified commit
  check: [mise, exec, --, bun, run, validate] # the default: the check that land runs on the merged tree
deploy: # optional: the production deploy and the URL that proves it
  command: [bun, run, deploy]
  url: https://example.com
  revision: https://example.com/health # optional: plain-text SHA or JSON { revision } (GET /health with APP_REVISION)
  waitSeconds: 90 # optional: seconds to poll revision while a rollout warms up
  verify: [bun, scripts/smoke.ts] # optional: extra post-deploy check with DEPLOY_URL and DEPLOY_SHA
autoRevert: # optional
  watch: [production] # unused: the Auto-revert workflow is gone
pr: # optional
  branchPrefix: clutch/cl- # the default: how bun run pr finds an agent's branch
tickets: # optional: clutch tickets add needs it
  prefix: CL # ticket ids are CL-1000, CL-1001 and so on
sast: auto # optional: auto (the default), codeql or semgrep
verification: # optional
  gate: enforce # off, observe or enforce (the default): what bun run pr open does with a missing flow
screens: # optional
  gate: enforce # off, observe or enforce (the default): what bun run pr merge does with a visible change that shows no screens
  paths: [apps/app/src/**] # optional: the files a user can see. The default is in tools/github/screens-gate.ts
  exclude: ['**/*.test.ts'] # optional: files that paths takes but a user cannot see
proposals: # optional
  gate: enforce # off, observe or enforce (the default): what bun run pr merge does with a visible change whose Intent names no direction
pr_size: # optional
  warn: 300 # the default: clutch labels warns above it
  exclude: [] # globs whose lines do not count, such as generated code
factory: # optional
  root: factory # the default: the folder of the factory tree. . is the project root
journeys: # optional: set webApp, inbox or both
  webApp: apps/app # the app that web journeys drive. Without it, the one app under apps/ with a web entry
  inbox: [bun, tools/inbox.ts] # the command that reads the test inbox for enterEmailCode and openEmailLink
coreJourneys: # optional: kickoff records one decision for each core journey
  sign-up: adopted
  sign-in:
    status: adopted
    without: # optional: each failure state that the product does not have
      wrong-password-refused: Sign-in is an emailed code. # required for each one
  billing-and-checkout:
    status: n/a # adopted or n/a
    reason: The product has no paid plan. # required for n/a
  # ... and onboarding, profile-management, roles-and-access, account-security, contact-support
budgets: # optional: kickoff fills it
  layoutShift: 0.01 # the cumulative layout shift limit of a journey
  clicks: { sign-up: 3 } # the clicks or taps to finish each core journey
  timeToValue: { event: first-note-added, seconds: 120 } # first screen to the activation event
fleet: # optional: the repositories the weekly digest reads
  - repo: eggdev/neighborhood # owner/name
    ref: main # the branch to read
```

`automerge.mode` tells the session judge what to do, and `automerge.step`
how far it reaches: bot PRs, then low-risk agent PRs, then medium-risk ones. See
[auto-merge](../../.agents/skills/deliver/references/pull-requests.md#auto-merge).

`sprig.land` sets the highest risk tier that `bun run pr land` merges and
pushes straight to `main`, with no PR. Without the block it is `off`, and
`bun run pr merge` releases and deploys after each merge. With it on, the
promoter in `tools/sprig/` verifies `main`, moves `sprig.verified`, and
releases and deploys only verified commits. `sprig.check` is the command that
`land` runs on the merged tree. Kickoff removes the block from a new project.
See [land](../../.agents/skills/deliver/references/pull-requests.md#land).

`verification.gate` tells `bun run pr open` what to do with a change that has
no passing verify receipt for a flow that the feature map asks for. `enforce`
refuses it unless `--unverified` gives a reason, `observe` prints that the gate
would block it, and `off` only writes the record. `clutch doctor` prints the
gate. See
[verification record](../../.agents/skills/deliver/references/pull-requests.md#verification-record).

`screens.gate` tells `bun run pr merge` what to do with a PR that changes a file
in `screens.paths` and shows no screens of its head. `enforce` refuses it,
`observe` prints that the gate would refuse it, and `off` skips the check.
`bun run pr shots` captures the screens. See
[screens](../../.agents/skills/deliver/references/pull-requests.md#screens).

`autoRevert.watch` listed checks or job names for the Auto-revert workflow,
which is gone: nothing reverts a PR on its own. The key stays valid so older
files still pass, and no tool reads it. Auto-merge and the red-main metric judge
main by the required checks alone. See
[rollback](../../docs/contributing/operations/rollback.md#auto-revert).

`journeys.webApp` names the app that `bun run journey` drives in a browser. Set
it when a repository has more than one app with a web entry, which is an Nx
`dev` target that is not tagged `platform:server` or `platform:native`. Without
it, the runner uses the one such app, and fails when there are several. See
[journeys](../../docs/contributing/setup/verification.md#journeys).

`coreJourneys` records whether the project has each core journey in the
[core journey catalog](../../docs/contributing/journeys/core.md). It lists all
8 of them, and each one it leaves out has a reason. Kickoff writes it.
`budgets` holds the quality budgets of the core journeys. The template
defaults are `layoutShift: 0.01` and 3 clicks for sign-up.

`fleet` lists the repositories that the T3 weekly digest task
reads each Monday, as the local authenticated user. See
[weekly digest](../../docs/contributing/capabilities/factory-observability.md#weekly-digest).

`sast` picks the static analysis engine that `.github/workflows/sast.yml` runs.
`auto` runs CodeQL where code scanning takes results and Semgrep elsewhere.
`codeql` fails the check where code scanning takes no results. `semgrep` runs
Semgrep even on a public repository. See
[CodeQL / SAST](../../docs/contributing/capabilities/codeql-sast.md).

The loader rejects unknown keys. Each error names its YAML path, such as
`template.repo` or `capabilities.codeql_sast.reason`. The `owner:` line is in
the one-way-door tier. The rest of the file merges as any other change.

## Init

`clutch init` adopts Clutch in a repository that does not have it yet. It
writes `clutch.yaml`, the tracker in `.clutch/`, the doctor baseline, and
missing tooling seeds. It never commits.

```sh
mise exec -- bun run clutch init --root ../shop --yes
```

Each capability that the repository has is adopted. Each core gap gets the
waiver "Decide during adoption." Replace each one with a reason and an issue.
Init keeps existing `.clutch/risk.yaml` and `.changeset/README.md` files, and
refuses a repository that already has `clutch.yaml`.

For a fresh project, use [the installer](#run-it) to copy and merge template
files, then complete kickoff and run the project's validation. Existing
projects port later changes manually.

## Use Clutch in another repository

Run capability checks from a local runner or T3 session with the target checkout:

```sh
mise exec -- bun run clutch doctor --root ../shop --check
```

The repository's `check-clutch` target already runs `doctor --check`.

## Doctor

`clutch doctor` shows each capability that a repository has, next to what its
`clutch.yaml` declares. It reads the registry of the Clutch checkout that runs
it. `--json` reports capabilities, evidence, and the registry commit.

```sh
mise exec -- bun run clutch doctor
mise exec -- bun run clutch doctor --root ../shop --json
mise exec -- bun run clutch doctor --phase P1
```

- Each line shows the detected state, the declared state and the evidence or
  the waiver reason. A summary line follows.
- A capability is present when every detect rule passes, and partial when
  some pass and one fails. It is unknown when the rules that did not pass are
  all unknown, such as remote rules without `--remote`.
- A repository without `clutch.yaml` reports each capability as undeclared.
- After the summary, a line names the SAST engine that `sast` in
  `clutch.yaml` runs, such as `SAST: auto -> codeql (public repository)`.
  Without `--remote`, doctor cannot tell CodeQL from Semgrep for `auto` and
  `codeql`, and prints `?`.
- With `--remote`, the last lines compare each file in `.github/rulesets/`
  with GitHub, as `clutch ruleset` does.
- In a repository with a native app, the last two lines describe this machine.
  One says whether `~/.config/clutch/build-machine.json` names a build machine.
  The other says whether T3 Code names a device pool. These lines are advice:
  they never change the exit code, and `--json` puts them in `machine`.
- `--category` and `--phase` narrow the report.
- `--remote` reads GitHub settings for the `remote:` rules: branch rules and
  protection, secret scanning, push protection, the merge queue, auto-merge,
  CodeQL default setup and recent review bot comments.
  It sends only `gh api` GET requests, for the origin repository or
  `--repo OWNER/NAME`. A setting that the token cannot read is
  unknown, and an unknown result never fails `--check`.
- It exits 0 after a report, and 1 when the registry or `clutch.yaml` is bad.

`clutch doctor --check` is the gate. It fails, and exits 1, in these cases:

- An adopted capability is not present.
- A core capability is not present, and `clutch.yaml` has no waiver or `n/a`
  for it. An extra capability only gets a warning.
- A waiver passed its `until` date, or its `issue` is done in `.clutch/issues/`.
- A capability dropped below `.clutch/doctor-baseline.json`.
- With `--remote`, `sast` is `codeql` on a private repository without GitHub
  Code Security, so `sast.yml` fails.
- With `--remote`, a ruleset on GitHub differs from its file in
  `.github/rulesets/`, or does not exist. See [Ruleset](#ruleset).
- `coreJourneys` adopts a core journey, and no journey in
  `features/*/journeys/` has its `Core:` line.
- `coreJourneys` adopts core journeys, and `budgets` lacks `layoutShift`,
  `timeToValue`, or `clicks` for an adopted one: `budget missing`.
- Kickoff is done (no `KICKOFF.md`), a feature has screens
  (`features/*/screens`), and `clutch.yaml` has no `coreJourneys`:
  `core journeys unrecorded`.

A remote rule that is unknown never fails the gate. When a capability's files
pass and only its remote rules are left, it is unknown without `--remote`, so
config alone never reads as present. When a capability rose
above the baseline, the gate exits 2. Then run
`mise exec -- bun run clutch doctor --write-baseline` to raise the baseline.
The baseline only moves up. A lower value needs `--allow-downgrade` and the
owner's review, because the baseline is a guardrail file.

## Ruleset

`clutch ruleset` compares each file in `.github/rulesets/` with the ruleset of
the same name on GitHub, for the origin repository or `--repo OWNER/NAME`.
`--apply` creates a ruleset that GitHub does not have, or updates the one with
the same name with PUT, then compares again. Run it after each change to a
ruleset file.

```sh
mise exec -- bun run clutch ruleset
mise exec -- bun run clutch ruleset --apply
```

- Only the keys that the file names count, because GitHub adds defaults. A
  list, such as the required checks, must hold the same items in any order.
- A bypass actor whose `actor_id` is `vars.NAME` gets the value of the
  repository variable `NAME`, so one file fits each project. When the variable
  is not set, the actor is left out with a note. The `main` ruleset names no
  variable: its one bypass actor is the repository admin role.
- It exits 0 when every ruleset matches, 2 when one differs or is missing, and
  1 when `gh` fails. Applying needs a token with admin rights on the repository.

## Metrics

`clutch metrics` reports how pull requests flow through a repository over a
window. It prints the factory numbers first: autonomy, cycle time and reverts,
with Warp's definitions. Then it prints merges per day, the share merged with no human action, the hours from
open to merge, main-red minutes, reverts, the agent share from
`Co-authored-by` trailers and agent branches, PR size, the merges with no
human action by auto-merge step, CI run times, the issues done and the
owner's agreement with the auto-merge dry run. It sends only
`gh api` GET requests, for the origin repository or `--repo OWNER/NAME`, so it
works from a clone and from the release binary in any project.

```sh
mise exec -- bun run clutch metrics
mise exec -- bun run clutch metrics --since 30d --json
mise exec -- bun run clutch metrics --verdicts
```

- `--since` takes a number of days, such as `14d`, the default.
- `--json` puts the factory numbers in the top-level `factory` object, with
  a count of PRs for each and one row for each PR. `factory.definitions` names
  the version of the rules, so a reader such as C-Suite can pin what each
  number means. `clutch metrics --repo eggdev/neighborhood --json | jq .factory`
  reads them for one project.
- The Sprig row counts the commits on the default branch with a `Sprig-Land`
  or a `Sprig-Revert` trailer, and the minutes since the oldest commit that
  the `verified` branch does not hold yet. `--json` has them in `sprig`. See
  [Sprig](../../docs/contributing/operations/sprig.md).
- A revert PR labelled `drill` is a rehearsal. It is counted as a drill, not a
  revert, in the reverts and the revert rate. `--json` has `reverts.drills`.
- `--json` prints the report for a digest. A section that GitHub does not
  answer is null, and `unavailable` names the reason.
- The issues done come from `.clutch/issues` in the checkout, so `--repo` for
  another repository reports them as unavailable. The same goes for
  `pr.branchPrefix` and `pr_size.exclude`: another repository gets the
  defaults.
- `--verdicts` lists the auto-merge dry-run verdicts that the owner has not
  graded, with the reasons, the link and the agreement streak. `--owner LOGIN`
  names the owner; it defaults to `automerge.owner` in `clutch.yaml`, then the
  CODEOWNERS default. See
  [grade the verdicts](../../.agents/skills/deliver/references/pull-requests.md#grade-the-verdicts).
- It exits 0 after a report, and 1 when `gh` fails for the merged pull requests.

See [factory telemetry](../../docs/contributing/capabilities/factory-observability.md)
for what each number counts.

## Capability registry

`docs/contributing/capabilities/registry.yaml` lists each capability that a
repository can adopt, and the rules that detect it. `clutch doctor` reads it.

Each rule checks the files that git tracks. An untracked file never counts.
`factory: check` is the one exception: it runs the check on the working tree.

| Rule                                  | Passes when                                                               |
| ------------------------------------- | ------------------------------------------------------------------------- |
| `file: <glob>`                        | A tracked file matches. `min` raises the count. `exclude` skips globs.    |
| `grep: { files, pattern }`            | A matching tracked file contains the regex.                               |
| `script: <name>`                      | The root `package.json` has the script.                                   |
| `target: <name>`                      | A `package.json` or `project.json` defines the Nx target.                 |
| `workflow: { on, uses, run, pinned }` | One workflow file matches every given field.                              |
| `yaml: { file, path, in }`            | The dotted path holds a value in the YAML or JSON file that is not empty. |
| `remote: <probe>`                     | The GitHub setting holds. It is unknown without `--remote`.               |
| `factory: agents`                     | Git tracks an `agents/*/agent.md` in the [factory tree](#factory) root.   |
| `factory: check`                      | The factory tree has an agent and passes `clutch factory --check`.        |
| `any` and `all`                       | They combine rules. An unknown rule inside `any` is skipped.              |

A `yaml` rule with `in` passes only when the value at the path, or an item of
a list there, is one of the listed values, such as
`{ file: clutch.yaml, path: screens.gate, in: [observe, enforce] }`.

The `remote: protected_main` probe passes when GitHub asks for pull requests
and the `validate` check on the default branch. When
`.github/rulesets/main.json` exists and GitHub has a ruleset with its name,
that ruleset must also match the file, as `clutch ruleset` compares them. Any
difference fails the probe, such as a missing check, no code owner review, or
an extra bypass actor. The report names each difference and the fix,
`mise exec -- bun run clutch ruleset --apply`. When the session cannot read
the ruleset, the probe is unknown. Without the file, or without a ruleset of
that name on GitHub, the classic branch protection still counts.

A capability is present when every `detect` rule passes. It is partial when
some pass and one fails, or when only `partial_if` rules pass. It is missing
when none pass, and the report shows the reasons that the failed rules give.
It is unknown when the rules that did not pass are all
unknown, such as remote rules without `--remote`. The registry is a guardrail
file: weakening it or waiving a rule needs the owner's approval.

## Test it

```sh
mise exec -- bun nx run-many -t test typecheck lint -p @repo/cli
```
