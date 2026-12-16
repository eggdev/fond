import { Schema } from 'effect';

export class SourceLeakError extends Schema.TaggedError<SourceLeakError>()('SourceLeakError', {
  exerciseId: Schema.String,
  leakedPaths: Schema.Array(Schema.String),
  message: Schema.String,
}) {}
