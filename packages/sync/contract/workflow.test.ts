import { expect, test } from 'bun:test';

import { compareManifests } from '@repo/sync/contract/compatibility';
import * as Define from '@repo/sync/contract/define';
import * as Groups from '@repo/sync/contract/groups';
import * as Manifest from '@repo/sync/contract/manifest';
import * as ContractRecord from '@repo/sync/contract/record';
import * as Workflow from '@repo/sync/contract/workflow';
import type {
  WorkflowMachine,
  WorkflowMachineSpec,
  WorkflowMetadata,
} from '@repo/sync/contract/workflow';

const organizationGroup = Groups.defineGroup('org');
const spaceGroup = Groups.defineGroup('space');

type ApprovalState = 'draft' | 'pending' | 'approved' | 'rejected';
type ApprovalEvent = 'submit' | 'approve' | 'reject';
type ApprovalEffect = 'notify-approver' | 'provision-access' | 'notify-requester';

function makeMachine<S extends string, E extends string, F extends string>(
  definition: WorkflowMachineSpec<S, E, F>,
): WorkflowMachine<S, E, F> {
  return {
    spec: () => definition,
    transition: (state, event) => {
      const edge = definition.transitions.find(
        (candidate) => candidate.from === state && candidate.event === event,
      );
      return edge
        ? { allowed: true, state: edge.to, effects: edge.effects }
        : { allowed: false, state, effects: [] };
    },
  };
}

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

const approvalWorkflow = Workflow.workflow('billing/approval', makeMachine(approvalSpec));

function between(before: ReadonlyArray<WorkflowMetadata>, after: ReadonlyArray<WorkflowMetadata>) {
  return compareManifests(
    Manifest.manifestOf([
      Define.defineContract('billing', { records: [], commands: [], loads: [], workflows: before }),
    ]),
    Manifest.manifestOf([
      Define.defineContract('billing', { records: [], commands: [], loads: [], workflows: after }),
    ]),
  ).map((change) => `${change.door} ${change.id}`);
}

test('workflow derives its contract, state record and effect job from one canonical machine', () => {
  const stateRecord = Workflow.workflowStateRecord('ApprovalState', approvalWorkflow, {
    extraFields: { spaceId: 'string' },
    groups: [spaceGroup.by('spaceId')],
  });
  const effectJob = Workflow.workflowEffectJob(approvalWorkflow);

  expect(approvalWorkflow.initial).toBe('draft');
  expect(approvalWorkflow.states).toEqual(['draft', 'pending', 'approved', 'rejected']);
  expect(stateRecord.fields.state).toEqual({
    kind: 'enum',
    values: ['draft', 'pending', 'approved', 'rejected'],
  });
  expect(stateRecord.fields.workflow).toEqual({
    kind: 'enum',
    values: ['billing/approval'],
  });
  expect(
    stateRecord.is({
      id: 'wf-1',
      workflow: 'billing/approval',
      state: 'pending',
      version: 1,
      terminal: false,
      updatedAt: '2026-12-02T00:00:00.000Z',
      spaceId: 's1',
    }),
  ).toBe(true);
  expect(effectJob.name).toBe('billing/approval-effect');
  expect(effectJob.payload.effect).toEqual({
    kind: 'enum',
    values: ['notify-approver', 'provision-access', 'notify-requester'],
  });
});

test('workflow rejects bad names, invalid specs, terminal exits and kernel drift', () => {
  expect(() => Workflow.workflow('approval', makeMachine(approvalSpec))).toThrow('kebab case');
  expect(() =>
    Workflow.workflow(
      'billing/broken',
      makeMachine({
        initial: 'missing',
        states: ['draft'],
        terminal: ['gone'],
        events: ['submit'],
        effects: [],
        transitions: [{ from: 'draft', event: 'submit', to: 'draft', effects: ['ghost'] }],
      }),
    ),
  ).toThrow('not in states');
  expect(() =>
    Workflow.workflow(
      'billing/terminal-exit',
      makeMachine({
        initial: 'done',
        states: ['done'],
        terminal: ['done'],
        events: ['reopen'],
        effects: [],
        transitions: [{ from: 'done', event: 'reopen', to: 'done', effects: [] }],
      }),
    ),
  ).toThrow('Terminal states must stay absorbing');
  expect(() =>
    Workflow.workflow('billing/drifted', {
      spec: () => approvalSpec,
      transition: (state) => ({ allowed: false, state, effects: [] }),
    }),
  ).toThrow('disagrees with spec().transitions');
  const noEffects = Workflow.workflow(
    'billing/plain',
    makeMachine({
      initial: 'open',
      states: ['open', 'closed'],
      terminal: ['closed'],
      events: ['close'],
      effects: [],
      transitions: [{ from: 'open', event: 'close', to: 'closed', effects: [] }],
    }),
  );
  expect(() => Workflow.workflowEffectJob(noEffects)).toThrow('declares no effects');
});

test('contracts validate workflow prefixes, duplicates and unlisted parts', () => {
  const dummyRecord = ContractRecord.record('Dummy', {
    fields: { id: 'string' },
    groups: [organizationGroup.ofScope],
  });
  expect(() =>
    Define.defineContract('notes', {
      records: [dummyRecord],
      commands: [],
      loads: [],
      workflows: [approvalWorkflow],
    }),
  ).toThrow('The workflow billing/approval is in the contract notes');
  expect(() =>
    Define.defineContract('billing', {
      records: [dummyRecord],
      commands: [],
      loads: [],
      workflows: [approvalWorkflow, approvalWorkflow],
    }),
  ).toThrow('declares billing/approval twice');
  const contract = Define.defineContract('billing', {
    records: [dummyRecord],
    commands: [],
    loads: [],
  });
  expect(Define.unlistedParts([contract, dummyRecord, approvalWorkflow], contract)).toEqual([
    { kind: 'workflow', name: 'billing/approval', list: 'workflows' },
  ]);
});

test('the manifest includes sorted workflows and leaves the client digest unchanged', () => {
  const without = Manifest.manifestOf([
    Define.defineContract('billing', { records: [], commands: [], loads: [] }),
  ]);
  const withWorkflow = Manifest.manifestOf([
    Define.defineContract('billing', {
      records: [],
      commands: [],
      loads: [],
      workflows: [approvalWorkflow],
    }),
  ]);
  expect(withWorkflow.digest).toBe(without.digest);
  expect(withWorkflow.workflows).toEqual([
    {
      name: 'billing/approval',
      contract: 'billing',
      initial: 'draft',
      states: ['approved', 'draft', 'pending', 'rejected'],
      terminal: ['approved', 'rejected'],
      events: ['approve', 'reject', 'submit'],
      effects: ['notify-approver', 'notify-requester', 'provision-access'],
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
    },
  ]);
});

test('compareManifests classifies additive workflow changes as two-way and breaking changes as one-way', () => {
  expect(between([], [approvalWorkflow])).toEqual(['two-way workflow-added:billing/approval']);
  expect(between([approvalWorkflow], [])).toEqual(['one-way workflow-removed:billing/approval']);

  const extended = Workflow.workflow(
    'billing/approval',
    makeMachine({
      ...approvalSpec,
      states: [...approvalSpec.states, 'cancelled'],
      terminal: [...approvalSpec.terminal, 'cancelled'],
      events: [...approvalSpec.events, 'cancel'],
      effects: [...approvalSpec.effects, 'log-cancel'],
      transitions: [
        ...approvalSpec.transitions,
        { from: 'draft', event: 'cancel', to: 'cancelled', effects: ['log-cancel'] },
      ],
    }),
  );
  expect(between([approvalWorkflow], [extended])).toEqual([
    'two-way workflow-effect-added:billing/approval.log-cancel',
    'two-way workflow-event-added:billing/approval.cancel',
    'two-way workflow-state-added:billing/approval.cancelled',
    'two-way workflow-transition-added:billing/approval.draft.cancel',
  ]);

  const narrowed = Workflow.workflow(
    'billing/approval',
    makeMachine({
      initial: 'pending',
      states: ['draft', 'pending', 'approved'],
      terminal: ['approved'],
      events: ['submit', 'approve'],
      effects: ['notify-approver', 'provision-access'],
      transitions: [
        { from: 'draft', event: 'submit', to: 'approved', effects: ['notify-approver'] },
        { from: 'pending', event: 'approve', to: 'approved', effects: ['provision-access'] },
      ],
    }),
  );
  expect(between([approvalWorkflow], [narrowed])).toEqual([
    'one-way workflow-effect-removed:billing/approval.notify-requester',
    'one-way workflow-event-removed:billing/approval.reject',
    'two-way workflow-initial-changed:billing/approval',
    'one-way workflow-state-removed:billing/approval.rejected',
    'one-way workflow-transition-changed:billing/approval.draft.submit',
    'two-way workflow-transition-effects-changed:billing/approval.pending.approve',
    'one-way workflow-transition-removed:billing/approval.pending.reject',
  ]);
});
