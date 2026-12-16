import { Result, Schema } from 'effect';

import { schemaErrors } from '@/schema-errors';

export type SchemaProblem = { key: string; reason: string };

/** Effect owns decoding, diagnostics and the JSON Schema exported for other validators. */
export function check(
  schema: Schema.ConstraintDecoder<unknown>,
  value: unknown,
  at: string,
  out: SchemaProblem[],
) {
  const decoded = Schema.decodeUnknownResult(schema, { errors: 'all', onExcessProperty: 'error' })(
    value,
  );
  if (Result.isSuccess(decoded)) {
    return;
  }
  for (const issue of schemaErrors(decoded.failure, at)) {
    out.push({ key: issue.path, reason: issue.message });
  }
}
