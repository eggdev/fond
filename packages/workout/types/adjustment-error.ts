import { Schema } from 'effect';

export class AdjustmentError extends Schema.TaggedError<AdjustmentError>()('AdjustmentError', {
  reason: Schema.String,
  message: Schema.String,
}) {}
