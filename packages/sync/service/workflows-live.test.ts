import { afterAll, expect, test } from 'bun:test';

import * as Define from '@repo/sync/contract/define';
import * as EngineGroups from '@repo/sync/contract/engine-groups';
import * as Workflow from '@repo/sync/contract/workflow';
import type { WorkflowMachine, WorkflowMachineSpec } from '@repo/sync/contract/workflow';
import * as Pool from '@repo/sync/runtime/pool';
import * as ServiceEventLog from '@repo/sync/service/event-log';
import * as Jobs from '@repo/sync/service/jobs';
import * as WorkflowEffects from '@repo/sync/service/workflow-effects';
import * as Workflows from '@repo/sync/service/workflows';
import { DatabaseTest } from '@repo/sync/testing/database';
import * as PoolState from '@repo/sync/testing/pool-state';
import * as TypeErrors from '@repo/sync/testing/type-errors';
import * as Client from '@repo/sync/ui/client';
import * as UiWorkflows from '@repo/sync/ui/workflows';
import { Deferred, Effect, Fiber, Layer, PubSub, Stream } from 'effect';

type ApprovalState = 'draft' | 'pending' | 'approved' | 'rejected';
type ApprovalEvent = 'submit' | 'approve' | 'reject';
type ApprovalEffect = 'notify-approver' | 'provision-access' | 'notify-requester';

const approvalSpec: WorkflowMachineSpec<ApprovalState, ApprovalEvent, ApprovalEffect> = {
  initial: 'draft',
  states: ['draft', 'pending', 'approved', 'rejected'],
  terminal: ['approved', 'rejected'],
  events: ['submit', 'approve', 'reject'],
  effects: ['notify-approver', 'provision-access', 'notify-requester'],
  transitions: [
    { from: 'draft', event: 'submit', to: 'pending', effects: ['notify-approver'] },
    {
      from: 'pending',
      event: 'approve',
      to: 'approved',
      effects: ['provision-access', 'notify-requester'],
    },
    { from: 'pending', event: 'reject', to: 'rejected', effects: ['notify-requester'] },
  ],
};

const approvalMachine: WorkflowMachine<ApprovalState, ApprovalEvent, ApprovalEffect> = {
  spec: () => approvalSpec,
  transition(state, event) {
    const edge = approvalSpec.transitions.find(
      (candidate) => candidate.from === state && candidate.event === event,
    );
    return edge
      ? { allowed: true, state: edge.to, effects: edge.effects }
      : { allowed: false, state, effects: [] };
  },
};

const approvalWorkflow = Workflow.workflow('billing/approval', approvalMachine);
const approvalStateRecord = Workflow.workflowStateRecord(
  'ApprovalWorkflowState',
  approvalWorkflow,
  {
    groups: [EngineGroups.organizationGroup.ofScope],
  },
);
const approvalEffectDeclaration = Workflow.workflowEffectJob(approvalWorkflow);
const billingContract = Define.defineContract('billing', {
  records: [approvalStateRecord],
  commands: [],
  loads: [],
  jobs: [approvalEffectDeclaration],
  workflows: [approvalWorkflow],
});

const effectJob = WorkflowEffects.defineWorkflowEffects(
  approvalWorkflow,
  approvalEffectDeclaration,
  {
    'notify-approver': () => Effect.void,
    'provision-access': () => Effect.void,
    'notify-requester': () => Effect.void,
  },
);

const binding = {
  workflow: approvalWorkflow,
  stateRecord: approvalStateRecord,
  effectJob,
  toRecord: WorkflowEffects.standardWorkflowRecord,
};

test('isolates workflow instances across organizations and streams live updates to Effect UI clients', async () => {
  const layer = Layer.mergeAll(ServiceEventLog.eventLog([billingContract]), Jobs.OutboxLive).pipe(
    Layer.provideMerge(DatabaseTest()),
  );
  const pool = Pool.createPool(
    [],
    { records: [approvalStateRecord], commands: [] },
    { stamps: PoolState.testStamps() },
  );
  const seenStates: (string | undefined)[] = [];

  const idsAfter = await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const log = yield* ServiceEventLog.EventLog;
        const sub = yield* log.subscribe('org-a');
        yield* PubSub.take(sub).pipe(
          Effect.flatMap((delta) => Effect.sync(() => pool.applyDeltas([delta]))),
          Effect.forever,
          Effect.forkScoped,
        );

        const initial = yield* Deferred.make<null>();
        const pending = yield* Deferred.make<null>();
        const approved = yield* Deferred.make<null>();
        const streamFiber = yield* UiWorkflows.workflowStateStream(
          approvalStateRecord,
          'req-live',
        ).pipe(
          Stream.runForEach((row) =>
            Effect.gen(function* () {
              seenStates.push(row?.state);
              const gate = [initial, pending, approved][seenStates.length - 1];
              if (gate) {
                yield* Deferred.succeed(gate, null);
              }
            }),
          ),
          Effect.provide(Client.ClientSync.layer(pool)),
          Effect.forkScoped,
        );

        yield* Deferred.await(initial);
        yield* Workflows.applyWorkflowEvent(binding, {
          organizationId: 'org-a',
          instanceId: 'req-live',
          eventId: 'ev-1',
          event: 'submit',
        });
        yield* Deferred.await(pending);

        yield* Workflows.applyWorkflowEvent(binding, {
          organizationId: 'org-b',
          instanceId: 'req-live',
          eventId: 'ev-1',
          event: 'submit',
        });

        yield* Workflows.applyWorkflowEvent(binding, {
          organizationId: 'org-a',
          instanceId: 'req-live',
          eventId: 'ev-2',
          event: 'approve',
        });
        yield* Deferred.await(approved);
        yield* Fiber.interrupt(streamFiber);

        const [ids] = yield* Stream.runCollect(
          UiWorkflows.workflowStateIdsStream(approvalStateRecord).pipe(Stream.take(1)),
        ).pipe(Effect.provide(Client.ClientSync.layer(pool)));
        return ids;
      }),
    ).pipe(Effect.provide(layer)),
  );

  expect(seenStates).toEqual([undefined, 'pending', 'approved']);
  expect(idsAfter).toEqual(['req-live']);
});

afterAll(TypeErrors.removeTypeFixtures);

test('defineWorkflowEffects rejects missing or undeclared Effect handlers at compile time', async () => {
  const errors =
    await TypeErrors.typeErrors(`import { workflow, workflowEffectJob } from '@repo/sync/contract/workflow';
import type { WorkflowMachine } from '@repo/sync/contract/workflow';
import { defineWorkflowEffects } from '@repo/sync/service/workflow-effects';
import { Effect } from 'effect';

type S = 'open' | 'closed';
type E = 'close';
type F = 'notify' | 'archive';
const machine: WorkflowMachine<S, E, F> = {
  spec: () => ({
    initial: 'open',
    states: ['open', 'closed'],
    terminal: ['closed'],
    events: ['close'],
    effects: ['notify', 'archive'],
    transitions: [{ from: 'open', event: 'close', to: 'closed', effects: ['notify', 'archive'] }],
  }),
  transition: () => ({ allowed: true, state: 'closed', effects: ['notify', 'archive'] }),
};
const wf = workflow('billing/close', machine);
const jobDecl = workflowEffectJob(wf);

export const missingHandler = defineWorkflowEffects(wf, jobDecl, {
  notify: () => Effect.void,
});
`);
  expect(errors.length).toBeGreaterThanOrEqual(1);
  expect(errors.join('\n')).toContain('archive');
}, 30_000);
