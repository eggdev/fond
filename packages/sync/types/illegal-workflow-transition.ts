import { Schema } from 'effect';

/**
 * Raised when a workflow event is not permitted from the instance's current
 * state by its LemmaScript-verified transition kernel.
 */
export class IllegalWorkflowTransition extends Schema.TaggedError<IllegalWorkflowTransition>()(
  'IllegalWorkflowTransition',
  {
    workflow: Schema.String,
    instanceId: Schema.String,
    state: Schema.String,
    event: Schema.String,
    reason: Schema.String,
  },
) {}
