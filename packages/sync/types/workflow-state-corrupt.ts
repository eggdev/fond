import { Schema } from 'effect';

/**
 * Raised when a persisted workflow row holds a state that is no longer
 * declared by its workflow machine specification.
 */
export class WorkflowStateCorrupt extends Schema.TaggedError<WorkflowStateCorrupt>()(
  'WorkflowStateCorrupt',
  {
    workflow: Schema.String,
    instanceId: Schema.String,
    state: Schema.String,
    reason: Schema.String,
  },
) {}
