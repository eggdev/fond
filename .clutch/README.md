# Clutch tracker

This folder is the task tracker for Clutch work. [`PLAN.md`](https://github.com/eggdev/clutch/blob/main/.clutch/PLAN.md) says what each phase means and why the issues sit where they do. It holds one Markdown file per issue in `issues/CL-NNN.md`. `TRACKER.md` is generated from those files on `main`, by each release (`mise exec -- bun run release`). A pull request commits only its own `issues/CL-NNN.md` changes, never `TRACKER.md`, so open PRs never conflict on it.

## One issue per PR

Each issue gets one branch (`clutch/cl-NNN-<slug>`) and one PR, opened ready for review, not as a draft. Commits and PR titles are Conventional Commits, such as `feat(cli): add clutch init (CL-015)`. Do not mix issues. When you find unrelated work, file it with `clutch issues new`, which gives it the next free id and `status: todo`, and keep going.

## Pull requests and stacks

Follow `.agents/skills/deliver/references/pull-requests.md`. Open, follow, stack and merge each PR with `mise exec -- bun run pr`. `bun run pr open` commits the issue as `done` before it pushes, because a merge can come as soon as the checks pass. The merge makes that true, so `main` never lags behind GitHub. `bun run pr ready <id> <number>` is optional: it adds the PR link. When a PR closes without a merge, set its issue back to `todo` in the next branch.

## Ready for the factory

C-Suite's factory picks up work that is ready. `factory.intake` in `clutch.yaml` names it, and this list names the same values. `clutch factory --check` fails when the two disagree.

- GitHub: an issue with the label `factory`.
- Linear: no label. Clutch takes no Linear work.
- Tracker: an issue file with `status: todo` and `owner: agent`, outside the `later` phase, whose dependencies are `done`. `clutch issues next` prints the first one.

C-Suite's `github-intake` automation watches the `factory` label. It adds `factory:running` while a lane works on the issue. Make the `factory` label in GitHub before you use it.

## Frontmatter

Use the [issue parser](../apps/cli/src/issues/parse.ts) and its
[fixtures](../apps/cli/src/issues/parse.test.ts) for the accepted fields.
Keep the Goal, Context, Acceptance criteria and Verify sections as the task brief.
For new screens or features, see [delivery](../docs/contributing/delivery.md)
for owner proof and product intent.

## Status values

Use `mise exec -- bun run clutch issues --help` to change issue state.
Don't call unmerged work done in conversation.

## Id ranges

- P0: `CL-001` to `CL-099`. P1 to P5: `CL-1xx` to `CL-5xx`.
- Neighborhood: `CL-6xx`. Bar Savvy: `CL-7xx`.
- Migrated `.delivery` records: `CL-8xx`.
- Deferred backlog: `CL-9xx`, phase `later`. `clutch issues next` never picks it. Brendan moves an issue out of `later` when it is time.

New issues take the next free id in their range. Once a phase's range is full, they take the next free id from `CL-9000` up, a range that every phase shares. Tickets number from `CL-1000`, so the two stay apart. Make them with `clutch issues new`, never by hand. Parallel branches cannot see each other's files, so two lanes that pick an id by hand can pick the same one. A coordinator reserves a block for each lane, such as `CL-118..CL-120`, and the lane passes it as `--range`. An issue that moves to another phase keeps its id, so links and waivers stay valid.

## Commands

Use `mise exec -- bun run clutch issues --help` for the issue tracker.
Don't commit the generated tracker. Mirroring issues to GitHub needs the owner's approval.

## Tickets

Tickets and committed issue files are separate trackers. Worktrees for the
same repository share the ticket store. Use `mise exec -- bun run clutch
tickets --help`, not direct SQLite edits. The
[transition tests](../apps/cli/src/tickets/change.test.ts) and
[command tests](../apps/cli/src/tickets/command.test.ts) exercise the contract.

### Capture

When the owner says "log this" in any thread, the agent runs `clutch tickets add "<title>" --description "<the owner's words>"`. When the owner says "just log it", it adds `--hold`. For a ticket of another project, it runs the command in a checkout of that project. Capture starts no work in the thread that captured.

A defect seen on screen, such as copy, a state, layout, motion or accessibility, also gets `clutch friction add "<what was seen>" --kind ux`. Gardening turns each one into a design rule.

### The first phases

The default phase file has entries for Triage, Planning, Build, Review and Deploy. Design has none yet, so a ticket that needs Design waits.

- Triage runs in a short thread of its own and changes no code. It fills the requirements from the description and the code, and never guesses a part that needs the owner's judgment. It writes the route with `route`. A route with `design` holds the ticket with a reason.
- Planning runs in a thread of its own via the verified `plan` workflow (`clutch workflow run plan --ticket <id>`). It scopes requirements and writes acceptance criteria back to the ticket.
- Build is the first phase of the work thread, in a new worktree, via the verified `implement` workflow (`clutch workflow run implement --ticket <id>`). It follows the `deliver` skill through "Verify and finalize". Its check is `validate`. A change that passes the pull request size limit becomes more than one branch, in order.
- Review runs in the work thread via the verified `review` workflow (`clutch workflow run review --ticket <id>`). Its check is `validate`.
- Deploy opens a pull request for each branch, as one stack, and links each one to the ticket. It babysits the stack and merges it from the bottom up with `pr merge`, with no `--owner`. When `pr merge` cannot merge, it sets the phase to `blocked`. Its check is `tickets merged`, so the ticket is done when its whole stack is on `main`.

### Phases

[Phase settings](./phases.yaml) decide which stages run and which require
the owner. Check a change with `mise exec -- bun run clutch tickets phases --check`.
[Dispatch tests](../apps/cli/src/tickets/dispatch.test.ts) cover claims,
limits and failure recovery.

Fond uses Codex for ticket threads and the [factory agents](../factory/agents/)
they run. If T3 reports success without a readable thread ID, Clutch blocks
the phase to prevent a duplicate launch. It also holds the ticket if later
phases need to reuse that thread.

Check T3 for the ticket ID before retrying. If no thread started, use
`tickets phase <id> <phase> ready` and release any hold from the failed launch.
To reconnect a running work thread, keep the ticket held, mark that phase
ready, then run `tickets claim <id> <phase> --as <name> --thread <thread-id>`
before releasing it.
