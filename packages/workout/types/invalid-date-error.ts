import { Schema } from 'effect';

export class InvalidDateError extends Schema.TaggedError<InvalidDateError>()('InvalidDateError', {
  date: Schema.String,
  message: Schema.String,
}) {}
