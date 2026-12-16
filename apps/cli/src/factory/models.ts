import { Schema } from 'effect';

import type { Kind } from '@/factory/common';

export const modelsKind = {
  id: 'models',
  path: 'models.yaml',
  format: 'yaml',
  schema: Schema.Struct({
    models: Schema.Array(
      Schema.Struct({
        id: Schema.String.check(Schema.isPattern(/^\S+$/u)).annotate({
          description: 'The model id that the harness takes, such as claude-opus-5-5.',
        }),
        harness: Schema.Literals(['claude', 'codex', 'qwen']).annotate({
          description: 'The agent CLI that runs the model.',
        }),
        where: Schema.optional(
          Schema.String.check(Schema.isPattern(/\S/u)).annotate({
            description: 'Where the model runs and how to reach it.',
          }),
        ),
        base_url: Schema.optional(
          Schema.String.check(Schema.isPattern(/^https?:\/\/\S+$/u)).annotate({
            description:
              'The base URL of an OpenAI-compatible server for the model, such as http://localhost:11434/v1. A scorer that judges with a qwen model needs it.',
          }),
        ),
      }),
    ).check(Schema.isMinLength(1)),
  }).annotate({
    title: 'models.yaml',
    description: 'Each model that an agent or a scorer in the tree may name.',
  }),
} satisfies Kind;
