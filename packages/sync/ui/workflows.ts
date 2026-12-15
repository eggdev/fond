import type { Model, RecordRow } from '@repo/sync/contract/record';
import type { Order, Where } from '@repo/sync/types/records';
import * as Client from '@repo/sync/ui/client';

/** Minimal shape required on a synced `WorkflowState` record for UI stream queries. */
export type SyncedWorkflowRow = RecordRow & {
  readonly id: string;
  readonly workflow: string;
  readonly state: string;
  readonly version: number;
  readonly terminal: boolean;
  readonly updatedAt: string;
};

/** Streams the live synced `WorkflowState` record for one workflow instance. */
export function workflowStateStream<Row extends SyncedWorkflowRow>(
  model: Model<Row>,
  instanceId: string,
) {
  return Client.recordValue(model, instanceId);
}

/** Streams synced workflow instance IDs ordered by most recently updated by default. */
export function workflowStateIdsStream<Row extends SyncedWorkflowRow>(
  model: Model<Row>,
  order?: Order<Row>,
  where?: Where<Row>,
) {
  return Client.recordIds(model, order ?? { by: 'updatedAt', direction: 'desc' }, where);
}
