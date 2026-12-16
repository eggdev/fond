import { Schema } from 'effect';

export class MotionNotFoundError extends Schema.TaggedError<MotionNotFoundError>()(
  'MotionNotFoundError',
  {
    motionId: Schema.String,
    message: Schema.String,
  },
) {}
