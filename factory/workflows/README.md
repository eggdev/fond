# Factory workflows

This folder holds LemmaScript-verified Software Factory workflows. Each workflow is
one canonical `<name>.machine.ts` file beside its generated `<name>.machine.dfy` and
`<name>.machine.dfy.gen` proofs, registered in `LemmaScript-files.txt`.

- Run `mise exec -- bun run clutch workflow list` to inspect registered workflows.
- Run `mise exec -- bun run clutch workflow run <name> --ticket <id>` (or `--issue <id>`) to execute a workflow locally through the Effect runner.
- Eligible steps run in parallel by default. Pass `--execution sequential` (or set `execution: 'sequential'` in `workflowSpec()`) to run eligible steps alphabetically one at a time.
- Run `mise exec -- bun run proof` to verify all manifest-listed workflow machines with Dafny.

See [decision 0011](../../docs/contributing/decisions/0011-verified-workflows-with-lemmascript.md) and [factory tree](../../docs/contributing/architecture/factory-tree.md).

`workflowSpec()` defines the verified graph. `workflowBindings` supplies exactly
one runtime binding per step and can name an `onFailAgent` to run before the next
round. With `--pr`, every step in a round receives the same PR head.
