import * as Fields from '@repo/sync/contract/fields';
import type { EnumField, RecordField } from '@repo/sync/contract/fields';
import type { GroupRef } from '@repo/sync/contract/groups';
import { job } from '@repo/sync/contract/job';
import type { JobDeclaration } from '@repo/sync/contract/job';
import * as ContractRecord from '@repo/sync/contract/record';
import type { RecordDeclaration, RecordFields } from '@repo/sync/contract/record';

/** One declared edge in an application workflow's transition graph. */
export type WorkflowTransitionSpec<
  State extends string = string,
  Event extends string = string,
  EffectName extends string = string,
> = {
  readonly from: State;
  readonly event: Event;
  readonly to: State;
  readonly effects: ReadonlyArray<EffectName>;
};

/**
 * The canonical specification returned by a LemmaScript-verified
 * `packages/<pkg>/workflows/<name>.machine.ts` file.
 */
export type WorkflowMachineSpec<
  State extends string = string,
  Event extends string = string,
  EffectName extends string = string,
> = {
  readonly initial: State;
  readonly states: ReadonlyArray<State>;
  readonly terminal: ReadonlyArray<State>;
  readonly events: ReadonlyArray<Event>;
  readonly effects: ReadonlyArray<EffectName>;
  readonly transitions: ReadonlyArray<WorkflowTransitionSpec<State, Event, EffectName>>;
};

/** Result of evaluating one transition in a pure workflow kernel. */
export type WorkflowStepOutcome<
  State extends string = string,
  EffectName extends string = string,
> = {
  readonly allowed: boolean;
  readonly state: State;
  readonly effects: ReadonlyArray<EffectName>;
};

/**
 * The pure transition kernel exported by `packages/<pkg>/workflows/<name>.machine.ts`.
 * `spec` and `transition` stay in that single canonical file so no duplicate
 * state list can drift from the verified machine.
 */
export type WorkflowMachine<
  State extends string = string,
  Event extends string = string,
  EffectName extends string = string,
> = {
  readonly spec: () => WorkflowMachineSpec<State, Event, EffectName>;
  readonly transition: (state: State, event: Event) => WorkflowStepOutcome<State, EffectName>;
};

/** Serializable workflow metadata carried on contracts and manifests. */
export type WorkflowMetadata<
  Name extends string = string,
  State extends string = string,
  Event extends string = string,
  EffectName extends string = string,
> = {
  readonly kind: 'workflow';
  readonly name: Name;
  readonly initial: State;
  readonly states: ReadonlyArray<State>;
  readonly terminal: ReadonlyArray<State>;
  readonly events: ReadonlyArray<Event>;
  readonly effects: ReadonlyArray<EffectName>;
  readonly transitions: ReadonlyArray<WorkflowTransitionSpec<State, Event, EffectName>>;
};

/** One application workflow, as a contract declares it from its `*.machine.ts` kernel. */
export type WorkflowDeclaration<
  Name extends string = string,
  State extends string = string,
  Event extends string = string,
  EffectName extends string = string,
> = WorkflowMetadata<Name, State, Event, EffectName> & {
  readonly machine: WorkflowMachine<State, Event, EffectName>;
};

const workflowName = /^[a-z][a-z0-9-]*\/[a-z][a-z0-9-]*$/u;

function duplicates(values: ReadonlyArray<string>): string[] {
  return [...new Set(values.filter((value, index) => values.indexOf(value) !== index))];
}

function sameList(left: ReadonlyArray<string>, right: ReadonlyArray<string>): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function checkLists(name: string, spec: WorkflowMachineSpec): string[] {
  const problems: string[] = [];
  if (spec.states.length === 0) {
    problems.push(`The workflow ${name} declares no states.`);
  }
  for (const twice of duplicates(spec.states)) {
    problems.push(`The workflow ${name} declares the state "${twice}" twice.`);
  }
  for (const twice of duplicates(spec.terminal)) {
    problems.push(`The workflow ${name} declares the terminal state "${twice}" twice.`);
  }
  for (const twice of duplicates(spec.events)) {
    problems.push(`The workflow ${name} declares the event "${twice}" twice.`);
  }
  for (const twice of duplicates(spec.effects)) {
    problems.push(`The workflow ${name} declares the effect "${twice}" twice.`);
  }
  const stateSet = new Set(spec.states);
  if (!stateSet.has(spec.initial)) {
    problems.push(
      `The workflow ${name} has initial state "${spec.initial}", which is not in states.`,
    );
  }
  for (const state of spec.terminal) {
    if (!stateSet.has(state)) {
      problems.push(`The workflow ${name} marks "${state}" terminal, which is not in states.`);
    }
  }
  return problems;
}

function checkTransitions<State extends string, Event extends string, EffectName extends string>(
  name: string,
  spec: WorkflowMachineSpec<State, Event, EffectName>,
  machine: WorkflowMachine<State, Event, EffectName>,
): string[] {
  const problems: string[] = [];
  const stateSet = new Set(spec.states);
  const terminalSet = new Set(spec.terminal);
  const eventSet = new Set(spec.events);
  const effectSet = new Set(spec.effects);
  const byEdge = new Map<string, WorkflowTransitionSpec>();

  for (const edge of spec.transitions) {
    if (!stateSet.has(edge.from)) {
      problems.push(`The workflow ${name} transitions from unknown state "${edge.from}".`);
    }
    if (!stateSet.has(edge.to)) {
      problems.push(`The workflow ${name} transitions to unknown state "${edge.to}".`);
    }
    if (!eventSet.has(edge.event)) {
      problems.push(`The workflow ${name} transitions on unknown event "${edge.event}".`);
    }
    if (terminalSet.has(edge.from)) {
      problems.push(
        `The workflow ${name} transitions out of terminal state "${edge.from}" on "${edge.event}". Terminal states must stay absorbing.`,
      );
    }
    for (const effect of edge.effects) {
      if (!effectSet.has(effect)) {
        problems.push(
          `The workflow ${name} emits undeclared effect "${effect}" on (${edge.from}, ${edge.event}).`,
        );
      }
    }
    const key = `${edge.from}\u0000${edge.event}`;
    if (byEdge.has(key)) {
      problems.push(`The workflow ${name} declares (${edge.from}, ${edge.event}) twice.`);
    } else {
      byEdge.set(key, edge);
    }
  }

  for (const state of spec.states) {
    for (const event of spec.events) {
      const declared = byEdge.get(`${state}\u0000${event}`);
      const outcome = machine.transition(state, event);
      if (declared) {
        if (
          !outcome.allowed ||
          outcome.state !== declared.to ||
          !sameList(outcome.effects, declared.effects)
        ) {
          problems.push(
            `The workflow ${name} transition(${state}, ${event}) disagrees with spec().transitions.`,
          );
        }
      } else if (outcome.allowed) {
        problems.push(
          `The workflow ${name} transition(${state}, ${event}) allows a transition that spec().transitions does not declare.`,
        );
      }
    }
  }
  return problems;
}

/**
 * Declares an application workflow from its single canonical `*.machine.ts`
 * kernel. The states, events, effects and transitions come directly from
 * `machine.spec()`, and `machine.transition` is verified against `spec()`.
 */
export function workflow<
  const Name extends string,
  const State extends string,
  const Event extends string,
  const EffectName extends string,
>(
  name: Name,
  machine: WorkflowMachine<State, Event, EffectName>,
): WorkflowDeclaration<Name, State, Event, EffectName> {
  const problems: string[] = [];
  if (!workflowName.test(name)) {
    problems.push(
      `The workflow name "${name}" is not \`<contract>/<name>\` in kebab case, such as \`billing/approval\`.`,
    );
  }
  const spec = machine.spec();
  problems.push(...checkLists(name, spec), ...checkTransitions(name, spec, machine));
  if (problems.length > 0) {
    throw new Error([...new Set(problems)].join('\n'));
  }
  return {
    kind: 'workflow',
    name,
    machine,
    initial: spec.initial,
    states: spec.states,
    terminal: spec.terminal,
    events: spec.events,
    effects: spec.effects,
    transitions: spec.transitions,
  };
}

/** The core fields of every synced workflow state record. */
export type WorkflowStateBaseFields<Name extends string, State extends string> = {
  readonly id: 'string';
  readonly workflow: EnumField<Name>;
  readonly state: EnumField<State>;
  readonly version: 'integer';
  readonly terminal: 'boolean';
  readonly updatedAt: 'string';
};

/**
 * Declares the synced `WorkflowState` record of one workflow. Its `state` enum
 * comes directly from `declared.states`, so no duplicate state list exists.
 */
export function workflowStateRecord<
  const RecordName extends string,
  const Name extends string,
  const State extends string,
  const Event extends string,
  const EffectName extends string,
>(
  recordName: RecordName,
  declared: WorkflowDeclaration<Name, State, Event, EffectName>,
  definition: {
    readonly groups: ReadonlyArray<GroupRef<keyof WorkflowStateBaseFields<Name, State> & string>>;
  },
): RecordDeclaration<RecordName, WorkflowStateBaseFields<Name, State>>;
export function workflowStateRecord<
  const RecordName extends string,
  const Name extends string,
  const State extends string,
  const Event extends string,
  const EffectName extends string,
  const ExtraFields extends Readonly<globalThis.Record<string, RecordField>>,
>(
  recordName: RecordName,
  declared: WorkflowDeclaration<Name, State, Event, EffectName>,
  definition: {
    readonly extraFields: ExtraFields;
    readonly groups: ReadonlyArray<
      GroupRef<(keyof WorkflowStateBaseFields<Name, State> | keyof ExtraFields) & string>
    >;
  },
): RecordDeclaration<RecordName, WorkflowStateBaseFields<Name, State> & ExtraFields>;
export function workflowStateRecord(
  recordName: string,
  declared: WorkflowMetadata,
  definition: {
    readonly extraFields?: Readonly<globalThis.Record<string, RecordField>>;
    readonly groups: ReadonlyArray<GroupRef>;
  },
) {
  const baseFields: WorkflowStateBaseFields<string, string> = {
    id: 'string',
    workflow: Fields.oneOf(declared.name),
    state: Fields.oneOf(...declared.states),
    version: 'integer',
    terminal: 'boolean',
    updatedAt: 'string',
  };
  const fields: RecordFields = definition.extraFields
    ? { ...baseFields, ...definition.extraFields }
    : baseFields;
  return ContractRecord.record(recordName, {
    fields,
    groups: definition.groups,
  });
}

/** The outbox job payload fields derived from one workflow declaration. */
export type WorkflowEffectPayloadFields<
  State extends string,
  Event extends string,
  EffectName extends string,
> = {
  readonly instanceId: 'string';
  readonly eventId: 'string';
  readonly event: EnumField<Event>;
  readonly fromState: EnumField<State>;
  readonly toState: EnumField<State>;
  readonly effect: EnumField<EffectName>;
  readonly version: 'integer';
  readonly data: 'object';
};

/**
 * Declares the outbox job that runs side effects emitted by one workflow.
 * All state, event and effect enums come directly from the workflow machine.
 */
export function workflowEffectJob<
  const Name extends string,
  const State extends string,
  const Event extends string,
  const EffectName extends string,
>(
  declared: WorkflowDeclaration<Name, State, Event, EffectName>,
): JobDeclaration<`${Name}-effect`, WorkflowEffectPayloadFields<State, Event, EffectName>> {
  if (declared.effects.length === 0) {
    throw new Error(
      `The workflow ${declared.name} declares no effects, so it needs no workflowEffectJob.`,
    );
  }
  return job(`${declared.name}-effect`, {
    payload: {
      instanceId: 'string',
      eventId: 'string',
      event: Fields.oneOf(...declared.events),
      fromState: Fields.oneOf(...declared.states),
      toState: Fields.oneOf(...declared.states),
      effect: Fields.oneOf(...declared.effects),
      version: 'integer',
      data: 'object',
    },
  });
}
