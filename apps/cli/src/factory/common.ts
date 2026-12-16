import type { Schema } from 'effect';

export const namePattern = '^[a-z0-9]+(?:-[a-z0-9]+)*$';

export type Kind = {
  id: string;
  path: string;
  format: 'markdown' | 'yaml';
  body?: string;
  schema: Schema.ConstraintDecoder<unknown>;
};
