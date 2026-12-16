import { Schema } from 'effect';

export class InvalidMotionIdError extends Schema.TaggedError<InvalidMotionIdError>()(
  'InvalidMotionIdError',
  {
    motionId: Schema.String,
    message: Schema.String,
  },
) {}
