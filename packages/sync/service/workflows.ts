import * as ContractChange from '@repo/sync/contract/change';
import type { GroupScope } from '@repo/sync/contract/groups';
import type { Model } from '@repo/sync/contract/record';
import type { WorkflowDeclaration } from '@repo/sync/contract/workflow';
import * as Workflows from '@repo/sync/repo/workflows';
import { Database } from '@repo/sync/service/database';
import type { SqlDatabase } from '@repo/sync/service/database';
import * as ServiceEventLog from '@repo/sync/service/event-log';
import * as Jobs from '@repo/sync/service/jobs';
import type { Job } from '@repo/sync/service/jobs';
import * as WorkflowEffects from '@repo/sync/service/workflow-effects';
import type {
  WorkflowEffectPayload,
  WorkflowSnapshot,
  WorkflowStateRecordShape,
} from '@repo/sync/service/workflow-effects';
import { IllegalWorkflowTransition } from '@repo/sync/types/illegal-workflow-transition';
import type { Change } from '@repo/sync/types/protocol';
import { WorkflowStateCorrupt } from '@repo/sync/types/workflow-state-corrupt';
import { Clock, Effect } from 'effect';

/** Configuration binding a workflow declaration to its synced record and optional outbox job. */
export type WorkflowBinding<
  Name extends string,
  State extends string,
  Event extends string,
  EffectName extends string,
  Row extends WorkflowStateRecordShape<Name, State>,
  R = never,
> = {
  readonly workflow: WorkflowDeclaration<Name, State, Event, EffectName>;
  readonly stateRecord: Model<Row>;
  readonly effectJob?: Job<WorkflowEffectPayload<State, Event, EffectName>, R>;
  readonly toRecord: (snapshot: WorkflowSnapshot<Name, State>) => Row;
};

/** Input for applying one idempotent event to a workflow instance. */
export type ApplyWorkflowEventInput<Event extends string> = {
  readonly organizationId: string;
  readonly instanceId: string;
  readonly eventId: string;
  readonly event: Event;
  readonly data?: Readonly<globalThis.Record<string, unknown>>;
  readonly scope?: GroupScope;
};

/** Outcome of stepping a workflow inside an existing SQLite transaction. */
export type WorkflowStepResult<
  Name extends string,
  State extends string,
  EffectName extends string,
> =
  | {
      readonly status: 'applied';
      readonly previousState: State;
      readonly snapshot: WorkflowSnapshot<Name, State>;
      readonly effects: ReadonlyArray<EffectName>;
      readonly changes: ReadonlyArray<Change>;
    }
  | {
      readonly status: 'duplicate';
      readonly snapshot: WorkflowSnapshot<Name, State>;
      readonly effects: readonly [];
      readonly changes: readonly [];
    };

/** Outcome of applying and committing one workflow event atomically. */
export type WorkflowApplyResult<
  Name extends string,
  State extends string,
  EffectName extends string,
> =
  | {
      readonly status: 'applied';
      readonly syncId: number;
      readonly previousState: State;
      readonly snapshot: WorkflowSnapshot<Name, State>;
      readonly effects: ReadonlyArray<EffectName>;
    }
  | {
      readonly status: 'duplicate';
      readonly syncId: number;
      readonly snapshot: WorkflowSnapshot<Name, State>;
      readonly effects: readonly [];
    };

function narrowState<State extends string>(
  states: ReadonlyArray<State>,
  value: string,
): State | undefined {
  return states.find((candidate) => candidate === value);
}

function decodeStoredSnapshot<
  Name extends string,
  State extends string,
  Event extends string,
  EffectName extends string,
>(
  declared: WorkflowDeclaration<Name, State, Event, EffectName>,
  instanceId: string,
  stored: {
    readonly state: string;
    readonly version: number;
    readonly terminal: boolean;
    readonly data: Readonly<globalThis.Record<string, unknown>>;
    readonly updatedAt: Date;
  },
): Effect.Effect<WorkflowSnapshot<Name, State>, WorkflowStateCorrupt> {
  const narrowed = narrowState(declared.states, stored.state);
  if (narrowed === undefined) {
    return Effect.fail(
      new WorkflowStateCorrupt({
        workflow: declared.name,
        instanceId,
        state: stored.state,
        reason: `Stored state "${stored.state}" is not declared by workflow ${declared.name}.`,
      }),
    );
  }
  return Effect.succeed({
    workflow: declared.name,
    instanceId,
    state: narrowed,
    version: stored.version,
    terminal: stored.terminal,
    data: stored.data,
    updatedAt: stored.updatedAt.toISOString(),
  });
}

/**
 * Applies one workflow event inside an existing SQLite transaction (`db`).
 * Validates the transition through the verified `*.machine.ts` kernel, writes
 * the state and deduplication row, enqueues emitted effects through `Outbox`,
 * and returns the synced `WorkflowState` change for the caller to commit.
 */
export function stepWorkflowInTransaction<
  Name extends string,
  State extends string,
  Event extends string,
  EffectName extends string,
  Row extends WorkflowStateRecordShape<Name, State>,
  R,
>(
  db: SqlDatabase,
  binding: WorkflowBinding<Name, State, Event, EffectName, Row, R>,
  input: ApplyWorkflowEventInput<Event>,
): Effect.Effect<WorkflowStepResult<Name, State, EffectName>, unknown, Jobs.Outbox> {
  const { workflow, stateRecord, effectJob, toRecord } = binding;
  const { organizationId, instanceId, eventId, event, data, scope } = input;
  return Effect.gen(function* () {
    const outbox = yield* Jobs.Outbox;
    const seen = yield* Workflows.findWorkflowEvent(
      db,
      organizationId,
      workflow.name,
      instanceId,
      eventId,
    );
    const existing = yield* Workflows.findWorkflowState(
      db,
      organizationId,
      workflow.name,
      instanceId,
    );
    if (seen) {
      if (!existing) {
        return yield* Effect.fail(
          new WorkflowStateCorrupt({
            workflow: workflow.name,
            instanceId,
            state: seen.toState,
            reason: `Event ${eventId} was recorded for ${workflow.name}/${instanceId}, but its state row is missing.`,
          }),
        );
      }
      const snapshot = yield* decodeStoredSnapshot(workflow, instanceId, existing);
      return { status: 'duplicate', snapshot, effects: [], changes: [] };
    }

    const currentSnapshot: WorkflowSnapshot<Name, State> | null = existing
      ? yield* decodeStoredSnapshot(workflow, instanceId, existing)
      : null;
    const currentState = currentSnapshot ? currentSnapshot.state : workflow.initial;
    const currentVersion = currentSnapshot ? currentSnapshot.version : 0;
    const currentData = currentSnapshot ? currentSnapshot.data : {};

    const outcome = workflow.machine.transition(currentState, event);
    if (!outcome.allowed) {
      return yield* Effect.fail(
        new IllegalWorkflowTransition({
          workflow: workflow.name,
          instanceId,
          state: currentState,
          event,
          reason: `Workflow ${workflow.name} rejects event "${event}" from state "${currentState}".`,
        }),
      );
    }

    const nowMs = yield* Clock.currentTimeMillis;
    const now = new Date(nowMs);
    const nextVersion = currentVersion + 1;
    const terminal = workflow.terminal.includes(outcome.state);
    const nextData: Readonly<globalThis.Record<string, unknown>> = data
      ? { ...currentData, ...data }
      : currentData;

    const inserted = yield* Workflows.insertWorkflowEvent(db, {
      organizationId,
      workflowName: workflow.name,
      instanceId,
      eventId,
      eventName: event,
      fromState: currentState,
      toState: outcome.state,
      version: nextVersion,
      createdAt: now,
    });
    if (!inserted) {
      const stored = yield* Workflows.findWorkflowState(
        db,
        organizationId,
        workflow.name,
        instanceId,
      );
      if (!stored) {
        return yield* Effect.fail(
          new WorkflowStateCorrupt({
            workflow: workflow.name,
            instanceId,
            state: currentState,
            reason: `Concurrent event ${eventId} already exists for ${workflow.name}/${instanceId}, but no state row was found.`,
          }),
        );
      }
      const snapshot = yield* decodeStoredSnapshot(workflow, instanceId, stored);
      return { status: 'duplicate', snapshot, effects: [], changes: [] };
    }

    const saved = yield* Workflows.upsertWorkflowState(db, {
      organizationId,
      workflowName: workflow.name,
      instanceId,
      state: outcome.state,
      version: nextVersion,
      terminal,
      data: nextData,
      updatedAt: now,
    });
    const snapshot = yield* decodeStoredSnapshot(workflow, instanceId, saved);

    if (outcome.effects.length > 0 && !effectJob) {
      return yield* Effect.die(
        new Error(
          `Workflow ${workflow.name} emitted effects (${outcome.effects.join(', ')}) on (${currentState}, ${event}) but no effectJob was provided to its binding.`,
        ),
      );
    }

    if (effectJob) {
      for (const [index, effect] of outcome.effects.entries()) {
        yield* outbox.enqueue(
          db,
          effectJob,
          {
            instanceId,
            eventId,
            event,
            fromState: currentState,
            toState: outcome.state,
            effect,
            version: nextVersion,
            data: nextData,
          },
          {
            id: WorkflowEffects.workflowEffectJobId(
              workflow.name,
              instanceId,
              eventId,
              index,
              effect,
            ),
            organizationId,
          },
        );
      }
    }

    const row = toRecord(snapshot);
    const change = ContractChange.upsertChange(stateRecord, row, scope ?? { organizationId });
    return {
      status: 'applied',
      previousState: currentState,
      snapshot,
      effects: outcome.effects,
      changes: [change],
    };
  });
}

/**
 * Applies one workflow event atomically over SQLite: state persistence,
 * event deduplication, transactional `Outbox` job dispatch and synced
 * `WorkflowState` commit all happen inside one `EventLog.commit` transaction.
 * Replaying an already-processed `eventId` is a no-op with zero side effects.
 */
export function applyWorkflowEvent<
  Name extends string,
  State extends string,
  Event extends string,
  EffectName extends string,
  Row extends WorkflowStateRecordShape<Name, State>,
  R,
>(
  binding: WorkflowBinding<Name, State, Event, EffectName, Row, R>,
  input: ApplyWorkflowEventInput<Event>,
): Effect.Effect<
  WorkflowApplyResult<Name, State, EffectName>,
  unknown,
  Database | ServiceEventLog.EventLog | Jobs.Outbox
> {
  const { workflow } = binding;
  const { organizationId, instanceId, eventId } = input;
  const txId = WorkflowEffects.workflowTransactionId(workflow.name, instanceId, eventId);
  return Effect.gen(function* () {
    const db = yield* Database;
    const log = yield* ServiceEventLog.EventLog;
    let outcome: WorkflowStepResult<Name, State, EffectName> | undefined;
    const syncId = yield* log.commit(organizationId, txId, (tx) =>
      stepWorkflowInTransaction(tx, binding, input).pipe(
        Effect.map((step) => {
          outcome = step;
          return step.changes;
        }),
      ),
    );
    if (outcome?.status === 'applied') {
      return {
        status: 'applied',
        syncId,
        previousState: outcome.previousState,
        snapshot: outcome.snapshot,
        effects: outcome.effects,
      };
    }
    if (outcome?.status === 'duplicate') {
      return {
        status: 'duplicate',
        syncId,
        snapshot: outcome.snapshot,
        effects: [],
      };
    }
    const stored = yield* Workflows.findWorkflowState(
      db,
      organizationId,
      workflow.name,
      instanceId,
    );
    if (!stored) {
      return yield* Effect.fail(
        new WorkflowStateCorrupt({
          workflow: workflow.name,
          instanceId,
          state: workflow.initial,
          reason: `Transaction ${txId} was already committed, but no state row exists for ${workflow.name}/${instanceId}.`,
        }),
      );
    }
    const snapshot = yield* decodeStoredSnapshot(workflow, instanceId, stored);
    return {
      status: 'duplicate',
      syncId,
      snapshot,
      effects: [],
    };
  });
}

/** Reads the persisted state of one workflow instance, or null when never started. */
export function readWorkflowState<
  Name extends string,
  State extends string,
  Event extends string,
  EffectName extends string,
>(
  declared: WorkflowDeclaration<Name, State, Event, EffectName>,
  organizationId: string,
  instanceId: string,
): Effect.Effect<WorkflowSnapshot<Name, State> | null, unknown, Database> {
  return Effect.gen(function* () {
    const db = yield* Database;
    const stored = yield* Workflows.findWorkflowState(
      db,
      organizationId,
      declared.name,
      instanceId,
    );
    if (!stored) {
      return null;
    }
    return yield* decodeStoredSnapshot(declared, instanceId, stored);
  });
}
