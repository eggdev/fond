import { Schema } from 'effect';

export class ValidationError extends Schema.TaggedError<ValidationError>()('ValidationError', {
  issues: Schema.Array(Schema.String),
  message: Schema.String,
}) {}
