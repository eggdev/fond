import { Schema } from 'effect';

import type { Kind } from '@/factory/common';

export const automationKind = {
  id: 'automation',
  path: 'automations/<name>/automation.md',
  format: 'markdown',
  body: 'The starting prompt that the agent gets.',
  schema: Schema.Struct({
    description: Schema.optional(
      Schema.String.check(Schema.isPattern(/\S/u)).annotate({
        description: 'One line that says what the automation does.',
      }),
    ),
    agent: Schema.String.check(Schema.isPattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u)).annotate({
      description: 'The name of a folder in agents/. A lowercase kebab-case name.',
    }),
    trigger: Schema.Union([
      Schema.Struct({
        type: Schema.Literal('schedule'),
        time: Schema.String.check(Schema.isPattern(/^(?:[01]\d|2[0-3]):[0-5]\d$/u)).annotate({
          description: "The runner's local time, as HH:MM.",
        }),
        weekdays: Schema.optional(
          Schema.Array(Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 6 })))
            .check(Schema.isMinLength(1), Schema.isMaxLength(7), Schema.isUnique())
            .annotate({ description: 'The days to run, 0 is Sunday. Leave it out for every day.' }),
        ),
      }).annotate({ description: 'Runs at a time of day.' }),
      Schema.Struct({
        type: Schema.Literal('github'),
        event: Schema.String.check(Schema.isPattern(/^[a-z][a-z_]*$/u)).annotate({
          description: 'The event, such as issue_labeled. Snake case.',
        }),
        label: Schema.optional(
          Schema.String.check(Schema.isPattern(/\S/u)).annotate({
            description: 'Only an issue or a PR with this label.',
          }),
        ),
      }).annotate({ description: 'Runs on a GitHub event in a repository.' }),
      Schema.Struct({
        type: Schema.Literal('linear'),
        label: Schema.optional(
          Schema.String.check(Schema.isPattern(/\S/u)).annotate({
            description: 'Only an issue with this label.',
          }),
        ),
      }).annotate({ description: 'Runs on a Linear issue.' }),
      Schema.Struct({ type: Schema.Literal('webhook') }).annotate({
        description: 'Runs on a call to a webhook.',
      }),
    ]).annotate({ description: 'What starts the agent. The type decides the other keys.' }),
    enabled: Schema.optional(
      Schema.Boolean.annotate({
        description: 'false stops the automation and keeps the file.',
        default: true,
      }),
    ),
  }).annotate({
    title: 'automation.md frontmatter',
    description:
      'What starts an agent without a person. The folder name is the automation name. The body of the file is the starting prompt.',
  }),
} satisfies Kind;
