import { Schema } from 'effect';

import type { Kind } from '@/factory/common';

export const scorerKind = {
  id: 'scorer',
  path: 'scorers/<name>/scorer.md',
  format: 'markdown',
  body: 'The judge prompt.',
  schema: Schema.Struct({
    description: Schema.optional(
      Schema.String.check(Schema.isPattern(/\S/u)).annotate({
        description: 'One line that says what the scorer grades.',
      }),
    ),
    agents: Schema.Array(
      Schema.String.check(Schema.isPattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u)).annotate({
        description: 'The name of a folder in agents/. A lowercase kebab-case name.',
      }),
    )
      .check(Schema.isMinLength(1), Schema.isUnique())
      .annotate({ description: 'The agents whose runs the scorer grades.' }),
    judge: Schema.String.check(Schema.isPattern(/\S/u)).annotate({
      description: 'An id in models.yaml, or the name of the person who grades.',
    }),
    labels: Schema.Array(
      Schema.Struct({
        value: Schema.String.check(Schema.isPattern(/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/u)).annotate({
          description: 'The label that the judge returns. Lowercase, with - or _ between words.',
        }),
        score: Schema.Number.check(Schema.isBetween({ minimum: 0, maximum: 1 })).annotate({
          description: 'From 0 to 1.',
        }),
        description: Schema.String.check(Schema.isPattern(/\S/u)).annotate({
          description: 'What the label means.',
        }),
      }),
    )
      .check(Schema.isMinLength(1), Schema.isMaxLength(20))
      .annotate({
        description:
          'The grades that the judge picks from. At least 1 label passes and at least 1 fails.',
      }),
    passingScore: Schema.Number.check(Schema.isBetween({ minimum: 0, maximum: 1 })).annotate({
      description: 'A run passes when its label scores this or more.',
    }),
    samplingRate: Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 100 })).annotate({
      description: 'The percent of runs that the scorer grades.',
    }),
  }).annotate({
    title: 'scorer.md frontmatter',
    description:
      'A judge that grades the runs of some agents. The folder name is the scorer name. The body of the file is the judge prompt.',
  }),
} satisfies Kind;
