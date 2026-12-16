import { Schema } from 'effect';

import type { Kind } from '@/factory/common';

export const benchmarkKind = {
  id: 'benchmark',
  path: 'benchmarks/<name>/benchmark.md',
  format: 'markdown',
  body: 'What the suite measures.',
  schema: Schema.Struct({
    description: Schema.String.check(Schema.isPattern(/\S/u)).annotate({
      description: 'One line that says what the suite compares.',
    }),
    agent: Schema.String.check(Schema.isPattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u)).annotate({
      description:
        'The name of a folder in agents/. Each run sends its prompt. A lowercase kebab-case name.',
    }),
    configs: Schema.Array(
      Schema.Struct({
        name: Schema.String.check(Schema.isPattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u)).annotate({
          description: 'The name that the results and --config use. A lowercase kebab-case name.',
        }),
        model: Schema.String.check(Schema.isPattern(/\S/u)).annotate({
          description: 'An id in models.yaml.',
        }),
      }),
    )
      .check(Schema.isMinLength(2), Schema.isMaxLength(6))
      .annotate({
        description:
          'The setups to compare. Each one runs the agent with its own model, and models.yaml gives the harness.',
      }),
    tasks: Schema.Array(
      Schema.Struct({
        name: Schema.String.check(Schema.isPattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u)).annotate({
          description: 'The name that the results and --task use. A lowercase kebab-case name.',
        }),
        commit: Schema.String.check(Schema.isPattern(/^[0-9a-f]{40}$/u)).annotate({
          description: 'The full SHA of the commit that the task starts from.',
        }),
        issue: Schema.String.check(Schema.isPattern(/^[\w.-]+(?:\/[\w.-]+)*$/u)).annotate({
          description:
            'The path of the issue file at the commit, from the repository root. The agent gets its text.',
        }),
        check: Schema.String.check(Schema.isPattern(/\S/u)).annotate({
          description:
            'The shell command that grades the result in the checkout. Exit 0 passes. $CLUTCH_BENCH_REPO is the repository that runs the suite.',
        }),
      }),
    )
      .check(Schema.isMinLength(1), Schema.isMaxLength(20))
      .annotate({
        description: 'The work that each config does. Each task starts from its own commit.',
      }),
  }).annotate({
    title: 'benchmark.md frontmatter',
    description:
      'A suite that runs one agent with 2 to 6 models on tasks pinned to commits. The folder name is the suite name. The body of the file says what the suite measures.',
  }),
} satisfies Kind;
