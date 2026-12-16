# Factory

This folder is the project's factory tree: the agents that work on the
project, the machines that run them and the models that they may use. The
[factory tree schema](https://github.com/eggdev/clutch/blob/main/docs/contributing/architecture/factory-tree.md)
names each path and key. `mise exec -- bun run clutch factory --check` checks
the tree, and `validate` runs it as `check-factory`.

| Path                          | Holds                                                        |
| ----------------------------- | ------------------------------------------------------------ |
| `agents/<name>/agent.md`      | One stage agent: its role, harness, model, runner and prompt |
| `runners/<name>.yaml`         | A machine that runs agents                                   |
| `scorers/<name>/scorer.md`    | A judge that grades the runs of some agents, and its prompt  |
| `workflows/<name>.machine.ts` | A LemmaScript-verified factory workflow and its Dafny proofs |
| `models.yaml`                 | Each model that an agent or a scorer may name                |

Clutch installs this tree once, as a seed. The project owns it after that, so
tune each prompt to the project. No command syncs it later. To take a newer
prompt, read Clutch's copy and port what applies in an ordinary pull request.

The 5 stage agents are `triage`, `spec`, `implement`, `review` and `verify`.
The verified factory workflows in `workflows/` are `plan`, `implement` and
`review`. Run `mise exec -- bun run clutch workflow list` to inspect them, or
add workflows and steps with `@tools/generators:workflow` and
`@tools/generators:workflow-step`.

The `acceptance-criteria` scorer grades an `implement` PR against the
Acceptance criteria of its `.clutch/issues` file, on `qwen3.8-27b`.
`mise exec -- bun run clutch score acceptance-criteria --pr <number>` runs it.
Its judge needs the `base_url` of its model in `models.yaml`.
