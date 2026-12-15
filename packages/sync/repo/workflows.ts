import type { SqlDatabase } from '@repo/sync/service/database';
import { storedRow } from '@repo/sync/service/stored-row';
import { Effect, Schema } from 'effect';

/** One persisted application workflow instance row in `sync_workflow_states`. */
export type WorkflowStateRow = {
  readonly organizationId: string;
  readonly workflowName: string;
  readonly instanceId: string;
  readonly state: string;
  readonly version: number;
  readonly terminal: boolean;
  readonly data: Readonly<globalThis.Record<string, unknown>>;
  readonly updatedAt: Date;
};

/** One applied application workflow event row in `sync_workflow_events`. */
export type WorkflowEventRow = {
  readonly organizationId: string;
  readonly workflowName: string;
  readonly instanceId: string;
  readonly eventId: string;
  readonly eventName: string;
  readonly fromState: string;
  readonly toState: string;
  readonly version: number;
  readonly createdAt: Date;
};

const RawStateRow = Schema.Struct({
  organization_id: Schema.String,
  workflow_name: Schema.String,
  instance_id: Schema.String,
  state: Schema.String,
  version: Schema.Number,
  terminal: Schema.Number,
  data: Schema.String,
  updated_at: Schema.Number,
});

const RawEventRow = Schema.Struct({
  organization_id: Schema.String,
  workflow_name: Schema.String,
  instance_id: Schema.String,
  event_id: Schema.String,
  event_name: Schema.String,
  from_state: Schema.String,
  to_state: Schema.String,
  version: Schema.Number,
  created_at: Schema.Number,
});

const JsonObject = Schema.Record(Schema.String, Schema.Unknown);
const decodeStates = Schema.decodeUnknownEffect(Schema.Array(RawStateRow));
const decodeEvents = Schema.decodeUnknownEffect(Schema.Array(RawEventRow));
const decodeJsonObject = Schema.decodeUnknownEffect(JsonObject);

function toStateRow(row: typeof RawStateRow.Type): Effect.Effect<WorkflowStateRow, unknown> {
  return Effect.try(() => JSON.parse(row.data)).pipe(
    Effect.flatMap(decodeJsonObject),
    Effect.map((data) => ({
      organizationId: row.organization_id,
      workflowName: row.workflow_name,
      instanceId: row.instance_id,
      state: row.state,
      version: row.version,
      terminal: row.terminal !== 0,
      data,
      updatedAt: new Date(row.updated_at),
    })),
  );
}

function toEventRow(row: typeof RawEventRow.Type): WorkflowEventRow {
  return {
    organizationId: row.organization_id,
    workflowName: row.workflow_name,
    instanceId: row.instance_id,
    eventId: row.event_id,
    eventName: row.event_name,
    fromState: row.from_state,
    toState: row.to_state,
    version: row.version,
    createdAt: new Date(row.created_at),
  };
}

/** Reads the current persisted state of one workflow instance, or null before its first event. */
export function findWorkflowState(
  db: SqlDatabase,
  organizationId: string,
  workflowName: string,
  instanceId: string,
): Effect.Effect<WorkflowStateRow | null, unknown> {
  return db`
    SELECT * FROM sync_workflow_states
    WHERE organization_id = ${organizationId}
      AND workflow_name = ${workflowName}
      AND instance_id = ${instanceId}
  `.pipe(
    Effect.flatMap(decodeStates),
    Effect.flatMap((rows) => {
      const [first] = rows;
      return first ? toStateRow(first) : Effect.succeed(null);
    }),
  );
}

/** Reads a previously processed event by its idempotency key, or null when unseen. */
export function findWorkflowEvent(
  db: SqlDatabase,
  organizationId: string,
  workflowName: string,
  instanceId: string,
  eventId: string,
): Effect.Effect<WorkflowEventRow | null, unknown> {
  return db`
    SELECT * FROM sync_workflow_events
    WHERE organization_id = ${organizationId}
      AND workflow_name = ${workflowName}
      AND instance_id = ${instanceId}
      AND event_id = ${eventId}
  `.pipe(
    Effect.flatMap(decodeEvents),
    Effect.map((rows) => {
      const [first] = rows;
      return first ? toEventRow(first) : null;
    }),
  );
}

/** Persists a workflow instance's updated state and returns the stored row. */
export function upsertWorkflowState(
  db: SqlDatabase,
  row: WorkflowStateRow,
): Effect.Effect<WorkflowStateRow, unknown> {
  return db`
    INSERT INTO sync_workflow_states (
      organization_id, workflow_name, instance_id, state, version, terminal, data, updated_at
    )
    VALUES (
      ${row.organizationId},
      ${row.workflowName},
      ${row.instanceId},
      ${row.state},
      ${row.version},
      ${row.terminal ? 1 : 0},
      ${JSON.stringify(row.data)},
      ${row.updatedAt.getTime()}
    )
    ON CONFLICT (organization_id, workflow_name, instance_id)
    DO UPDATE SET
      state = excluded.state,
      version = excluded.version,
      terminal = excluded.terminal,
      data = excluded.data,
      updated_at = excluded.updated_at
    RETURNING *
  `.pipe(
    Effect.flatMap(decodeStates),
    Effect.flatMap(storedRow('sync_workflow_states')),
    Effect.flatMap(toStateRow),
  );
}

/**
 * Records a processed workflow event. Returns the inserted row on first
 * sight, or null when `(organizationId, workflowName, instanceId, eventId)`
 * was already recorded.
 */
export function insertWorkflowEvent(
  db: SqlDatabase,
  row: WorkflowEventRow,
): Effect.Effect<WorkflowEventRow | null, unknown> {
  return db`
    INSERT INTO sync_workflow_events (
      organization_id, workflow_name, instance_id, event_id, event_name,
      from_state, to_state, version, created_at
    )
    VALUES (
      ${row.organizationId},
      ${row.workflowName},
      ${row.instanceId},
      ${row.eventId},
      ${row.eventName},
      ${row.fromState},
      ${row.toState},
      ${row.version},
      ${row.createdAt.getTime()}
    )
    ON CONFLICT (organization_id, workflow_name, instance_id, event_id)
    DO NOTHING
    RETURNING *
  `.pipe(
    Effect.flatMap(decodeEvents),
    Effect.map((rows) => {
      const [first] = rows;
      return first ? toEventRow(first) : null;
    }),
  );
}

/** Lists all applied events of one workflow instance in version order. */
export function listWorkflowEvents(
  db: SqlDatabase,
  organizationId: string,
  workflowName: string,
  instanceId: string,
): Effect.Effect<ReadonlyArray<WorkflowEventRow>, unknown> {
  return db`
    SELECT * FROM sync_workflow_events
    WHERE organization_id = ${organizationId}
      AND workflow_name = ${workflowName}
      AND instance_id = ${instanceId}
    ORDER BY version ASC
  `.pipe(
    Effect.flatMap(decodeEvents),
    Effect.map((rows) => rows.map(toEventRow)),
  );
}
