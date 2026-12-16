import { Schema } from 'effect';

export class PlanningError extends Schema.TaggedError<PlanningError>()('PlanningError', {
  archetype: Schema.String,
  message: Schema.String,
}) {}
