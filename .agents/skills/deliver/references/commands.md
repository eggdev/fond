# Commands

Use the repo's command for each step. Run through `mise exec --` to select pinned tools.

- `mise exec -- bun run clutch --help` lists the project commands and their options.
- `mise exec -- bun run pr --help` lists pull request commands. Follow the [pull request
  workflow](./pull-requests.md) for destination decisions and [babysit](../../babysit-pr/SKILL.md)
  for each review round.
- `mise exec -- bun run pr land [--issue CL-123] [--dry-run]` lands a task branch on
  the default branch under Sprig. See [land](./pull-requests.md#land).
- `mise exec -- bun run validate` is the delivery gate. Use `--changed` for iteration.
- See [releases](../../../../docs/contributing/setup/releases.md) for release recovery.

Use `pr wait`, `pr failures`, `pr merge` and `pr land` instead of rebuilding those workflows
with host commands. The owner grades review verdicts. Do not react on the owner's behalf.
