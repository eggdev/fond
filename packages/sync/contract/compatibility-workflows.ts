import type { ManifestChange } from '@repo/sync/contract/change-doors';
import * as ChangeDoors from '@repo/sync/contract/change-doors';
import type { ManifestWorkflow, ManifestWorkflowTransition } from '@repo/sync/contract/manifest';

/**
 * Compatibility rules for application workflows between two manifests.
 * Persisted SQLite workflow instances hold stored states and in-flight events
 * or outbox effects, so removing a workflow, state, event, effect or legal
 * transition is one-way. Adding new states, events, effects or transitions is
 * two-way.
 */

function setChanges(
  workflowName: string,
  noun: 'state' | 'event' | 'effect',
  before: ReadonlyArray<string>,
  after: ReadonlyArray<string>,
): ManifestChange[] {
  const old = new Set(before);
  const next = new Set(after);
  const changes: ManifestChange[] = [];
  for (const item of before) {
    if (!next.has(item)) {
      changes.push(
        ChangeDoors.oneWay(
          `workflow-${noun}-removed:${workflowName}.${item}`,
          `${workflowName} loses the ${noun} ${item}. Existing workflow instances or queued work may still refer to it.`,
        ),
      );
    }
  }
  for (const item of after) {
    if (!old.has(item)) {
      changes.push(
        ChangeDoors.twoWay(
          `workflow-${noun}-added:${workflowName}.${item}`,
          `${workflowName} gains the ${noun} ${item}.`,
        ),
      );
    }
  }
  return changes;
}

function terminalChanges(before: ManifestWorkflow, after: ManifestWorkflow): ManifestChange[] {
  const keptStates = new Set(before.states.filter((state) => after.states.includes(state)));
  const oldTerminal = new Set(before.terminal);
  const nextTerminal = new Set(after.terminal);
  const changes: ManifestChange[] = [];
  for (const state of keptStates) {
    if (!oldTerminal.has(state) && nextTerminal.has(state)) {
      changes.push(
        ChangeDoors.oneWay(
          `workflow-terminal-added:${after.name}.${state}`,
          `${after.name} marks existing state ${state} terminal, blocking further transitions on live instances.`,
        ),
      );
    } else if (oldTerminal.has(state) && !nextTerminal.has(state)) {
      changes.push(
        ChangeDoors.oneWay(
          `workflow-terminal-removed:${after.name}.${state}`,
          `${after.name} stops treating ${state} as terminal, weakening its absorbing guarantee.`,
        ),
      );
    }
  }
  return changes;
}

function edgeKey(edge: ManifestWorkflowTransition): string {
  return `${edge.from}.${edge.event}`;
}

function transitionChanges(before: ManifestWorkflow, after: ManifestWorkflow): ManifestChange[] {
  const oldEdges = new Map(before.transitions.map((edge) => [edgeKey(edge), edge]));
  const nextEdges = new Map(after.transitions.map((edge) => [edgeKey(edge), edge]));
  const changes: ManifestChange[] = [];
  for (const [key, oldEdge] of oldEdges) {
    const nextEdge = nextEdges.get(key);
    if (!nextEdge) {
      changes.push(
        ChangeDoors.oneWay(
          `workflow-transition-removed:${after.name}.${key}`,
          `${after.name} removes the transition (${oldEdge.from}, ${oldEdge.event}) -> ${oldEdge.to}.`,
        ),
      );
    } else if (oldEdge.to !== nextEdge.to) {
      changes.push(
        ChangeDoors.oneWay(
          `workflow-transition-changed:${after.name}.${key}`,
          `${after.name} redirects (${oldEdge.from}, ${oldEdge.event}) from ${oldEdge.to} to ${nextEdge.to}.`,
        ),
      );
    } else if (!ChangeDoors.same(oldEdge.effects, nextEdge.effects)) {
      changes.push(
        ChangeDoors.twoWay(
          `workflow-transition-effects-changed:${after.name}.${key}`,
          `${after.name} updates the side effects emitted on (${oldEdge.from}, ${oldEdge.event}).`,
        ),
      );
    }
  }
  for (const [key, nextEdge] of nextEdges) {
    if (!oldEdges.has(key)) {
      changes.push(
        ChangeDoors.twoWay(
          `workflow-transition-added:${after.name}.${key}`,
          `${after.name} adds the transition (${nextEdge.from}, ${nextEdge.event}) -> ${nextEdge.to}.`,
        ),
      );
    }
  }
  return changes;
}

function keptWorkflow(before: ManifestWorkflow, after: ManifestWorkflow): ManifestChange[] {
  const changes: ManifestChange[] = [];
  if (before.initial !== after.initial) {
    changes.push(
      ChangeDoors.twoWay(
        `workflow-initial-changed:${after.name}`,
        `${after.name} starts new instances in ${after.initial} instead of ${before.initial}.`,
      ),
    );
  }
  changes.push(
    ...setChanges(after.name, 'state', before.states, after.states),
    ...terminalChanges(before, after),
    ...setChanges(after.name, 'event', before.events, after.events),
    ...setChanges(after.name, 'effect', before.effects, after.effects),
    ...transitionChanges(before, after),
  );
  return changes;
}

/** The changes between two workflow lists. Removing a workflow is one-way; adding one is two-way. */
export function workflowChanges(
  before: ReadonlyArray<ManifestWorkflow>,
  after: ReadonlyArray<ManifestWorkflow>,
): ManifestChange[] {
  const workflows = ChangeDoors.split(before, after);
  return [
    ...workflows.removed.map(({ name }) =>
      ChangeDoors.oneWay(
        `workflow-removed:${name}`,
        `${name} is gone. Persisted instances of that workflow can no longer transition.`,
      ),
    ),
    ...workflows.added.map(({ name }) =>
      ChangeDoors.twoWay(`workflow-added:${name}`, `${name} is a workflow of its own.`),
    ),
    ...workflows.kept.flatMap(([old, next]) => keptWorkflow(old, next)),
  ];
}
