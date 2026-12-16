import { SchemaIssue } from 'effect';
import type { Schema } from 'effect';

/** Keep CLI diagnostics consistent while retaining each file format's path notation. */
export function schemaErrors(error: Schema.SchemaError, at = '', dottedIndices = false) {
  return SchemaIssue.makeFormatterStandardSchemaV1()(error.issue).issues.map((issue) => {
    let path = at;
    for (const segment of issue.path ?? []) {
      const key = typeof segment === 'object' ? segment.key : segment;
      path +=
        typeof key === 'number' && !dottedIndices ? `[${key}]` : `${path ? '.' : ''}${String(key)}`;
    }
    return { path, message: issue.message };
  });
}
