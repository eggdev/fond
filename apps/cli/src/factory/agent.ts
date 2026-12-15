import { Schema } from 'effect';

import type { Kind } from '@/factory/common';

export const agentKind = {
  id: 'agent',
  path: 'agents/<name>/agent.md',
  format: 'markdown',
  body: 'The prompt of the agent.',
  schema: Schema.Struct({
    role: Schema.Literals([
      'foreman',
      'triage',
      'spec',
      'implement',
      'review',
      'verify',
      'custom',
    ]).annotate({
      description: 'The stage that the agent runs. At most 1 agent in a tree is the foreman.',
    }),
    description: Schema.String.check(Schema.isPattern(/\S/u)).annotate({
      description: 'One line that says when to use this agent.',
    }),
    harness: Schema.Literals(['claude', 'codex', 'qwen']).annotate({
      description: 'The agent CLI that runs the agent.',
    }),
    model: Schema.String.check(Schema.isPattern(/\S/u)).annotate({
      description: 'An id in models.yaml.',
    }),
    runner: Schema.String.check(Schema.isPattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u)).annotate({
      description: 'The name of a file in runners/, without .yaml. A lowercase kebab-case name.',
    }),
    reads: Schema.optional(
      Schema.Array(
        Schema.String.check(Schema.isPattern(/^(?!\/)(?!(?:.*\/)?\.\.?(?:\/|$))\S+$/u)).annotate({
          description:
            'A file or a folder, from the project root (the repository root, not the tree root).',
        }),
      )
        .check(Schema.isMinLength(1), Schema.isUnique())
        .annotate({
          description:
            'The docs that the agent must read. Each path must exist, and the prompt must link it as a Markdown link.',
        }),
    ),
  }).annotate({
    title: 'agent.md frontmatter',
    description:
      'The settings of one agent in a factory tree. The folder name is the agent name. The body of the file is the prompt.',
  }),
} satisfies Kind;
