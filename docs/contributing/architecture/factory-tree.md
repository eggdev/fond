# Factory tree

Run `mise exec -- bun run clutch factory --check` to validate the tree.
A Markdown item has typed YAML frontmatter and an executable prompt body.

## Paths

[Item kinds](https://github.com/eggdev/clutch/blob/main/apps/cli/src/factory/kinds.ts) define the paths and formats.
[Root selection](https://github.com/eggdev/clutch/blob/main/apps/cli/src/factory-command.ts) handles the default
`factory/` directory, `factory.root` and `--root`.

## agent.md

Use an [installed agent](../../../factory/agents/implement/agent.md) as an example.
`reads` points to paths from the repository root. The prompt links the same
paths from the agent file. Declare only the guidance the stage needs.
[Read validation and examples](https://github.com/eggdev/clutch/blob/main/apps/cli/src/factory/reads.test.ts).

## automation.md

[Scheduled automation fixture](https://github.com/eggdev/clutch/blob/main/apps/cli/src/factory/fixtures/good/automations/nightly-triage/automation.md).

## runners/\<name\>.yaml

[Runner example](../../../factory/runners/spark.yaml).
Put repository-wide setup in `worktree.setup` in `clutch.yaml`. A runner
adds only what its machine needs before that setup.

## scorer.md

[Acceptance criteria scorer](../../../factory/scorers/acceptance-criteria/scorer.md).

## benchmark.md

[Model benchmark](https://github.com/eggdev/clutch/blob/main/factory/benchmarks/implement-models/benchmark.md).

## models.yaml

[Configured models](../../../factory/models.yaml).

## Rules across files

The JSON schemas validate single files. `clutch factory --check` also
verifies [references](https://github.com/eggdev/clutch/blob/main/apps/cli/src/factory/references.ts),
[workflow proofs](https://github.com/eggdev/clutch/blob/main/apps/cli/src/factory/workflows.ts) and
[prompt links](https://github.com/eggdev/clutch/blob/main/apps/cli/src/factory/reads.ts).
[Factory test cases](https://github.com/eggdev/clutch/blob/main/apps/cli/src/factory/check.test.ts) exercise
the combined checks.

## Ready for the factory

Set [work intake](../capabilities/factory-as-code.md#ready-for-the-factory) in
`clutch.yaml`. [Intake validation](https://github.com/eggdev/clutch/blob/main/apps/cli/src/factory/intake-doc.test.ts)
exercises the tracker contract.

## JSON Schema files

Effect Schema declarations drive both the CLI and its generated JSON Schema.
The [schema test](https://github.com/eggdev/clutch/blob/main/apps/cli/src/factory/schema-files.test.ts) compares
the generated artifacts with the committed ones. A Markdown schema validates
frontmatter, not the prompt.

## Add a key or a kind

Change the Effect Schema and exercise the new behavior in
[factory tests](https://github.com/eggdev/clutch/blob/main/apps/cli/src/factory/check.test.ts). Regenerate the
schemas with:

```sh
mise exec -- bun run clutch factory --write-schemas apps/cli/schemas/factory
```
