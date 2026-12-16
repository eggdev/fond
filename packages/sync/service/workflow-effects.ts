import { checkHalves } from '@repo/sync/contract/halves';
import type { JobDeclaration } from '@repo/sync/contract/job';
import type { RecordRow } from '@repo/sync/contract/record';
import type {
  WorkflowDeclaration,
  WorkflowEffectPayloadFields,
} from '@repo/sync/contract/workflow';
import * as Jobs from '@repo/sync/service/jobs';
import type { Job, JobContext } from '@repo/sync/service/jobs';
import type { Effect } from 'effect';

/** The standard fields present on every synced `WorkflowState` record. */
export type WorkflowStateRecordShape<
  Name extends string = string,
  State extends string = string,
> = RecordRow & {
  readonly id: string;
  readonly workflow: Name;
  readonly state: State;
  readonly version: number;
  readonly terminal: boolean;
  readonly updatedAt: string;
};

/** Snapshot of one persisted workflow instance. */
export type WorkflowSnapshot<Name extends string = string, State extends string = string> = {
  readonly workflow: Name;
  readonly instanceId: string;
  readonly state: State;
  readonly version: number;
  readonly terminal: boolean;
  readonly data: Readonly<globalThis.Record<string, unknown>>;
  readonly updatedAt: string;
};

/** Payload delivered to an Effect side-effect handler through the transactional outbox. */
export type WorkflowEffectPayload<
  State extends string = string,
  Event extends string = string,
  EffectName extends string = string,
> = {
  readonly instanceId: string;
  readonly eventId: string;
  readonly event: Event;
  readonly fromState: State;
  readonly toState: State;
  readonly effect: EffectName;
  readonly version: number;
  readonly data: Readonly<globalThis.Record<string, unknown>>;
};

/** Exhaustive typed handler map covering every effect declared by a workflow machine. */
export type WorkflowEffectHandlers<
  State extends string,
  Event extends string,
  EffectName extends string,
  R = never,
> = Readonly<
  globalThis.Record<
    EffectName,
    (
      payload: WorkflowEffectPayload<State, Event, EffectName>,
      context: JobContext,
    ) => Effect.Effect<void, unknown, R>
  >
>;

/** Rejects undeclared handler keys alongside missing keys at compile time. */
type NoExtraHandlers<EffectName extends string, Handlers> = [
  Exclude<keyof Handlers & string, EffectName>,
] extends [never]
  ? unknown
  : { readonly undeclaredEffect: Exclude<keyof Handlers & string, EffectName> };

/**
 * Binds exhaustive typed Effect handlers to a workflow's outbox effect job.
 * Every effect declared by the `*.machine.ts` kernel must have a handler, and
 * undeclared handlers fail both compilation and module load.
 */
export function defineWorkflowEffects<
  const Name extends string,
  const State extends string,
  const Event extends string,
  const EffectName extends string,
  const Handlers extends WorkflowEffectHandlers<State, Event, EffectName, R>,
  R = never,
>(
  declared: WorkflowDeclaration<Name, State, Event, EffectName>,
  effectJob: JobDeclaration<
    `${Name}-effect`,
    WorkflowEffectPayloadFields<State, Event, EffectName>
  >,
  handlers: Handlers & NoExtraHandlers<EffectName, Handlers>,
): Job<WorkflowEffectPayload<State, Event, EffectName>, R> & { readonly name: `${Name}-effect` } {
  checkHalves(declared.name, 'effect handler', declared.effects, Object.keys(handlers));
  return Jobs.defineJob(effectJob, (payload, context) =>
    handlers[payload.effect](payload, context),
  );
}

/** Builds the standard synced `WorkflowState` row when no extra record fields exist. */
export function standardWorkflowRecord<Name extends string, State extends string>(
  snapshot: WorkflowSnapshot<Name, State>,
): WorkflowStateRecordShape<Name, State> {
  return {
    id: snapshot.instanceId,
    workflow: snapshot.workflow,
    state: snapshot.state,
    version: snapshot.version,
    terminal: snapshot.terminal,
    updatedAt: snapshot.updatedAt,
  };
}

/** Deterministic idempotency key for the sync event log transaction of a workflow event. */
export function workflowTransactionId(
  workflowName: string,
  instanceId: string,
  eventId: string,
): string {
  return `wf:${workflowName}:${instanceId}:${eventId}`;
}

/** Deterministic outbox job ID for one side effect emitted by one workflow event. */
export function workflowEffectJobId(
  workflowName: string,
  instanceId: string,
  eventId: string,
  index: number,
  effect: string,
): string {
  return `wf:${workflowName}:${instanceId}:${eventId}:${index}:${effect}`;
}
