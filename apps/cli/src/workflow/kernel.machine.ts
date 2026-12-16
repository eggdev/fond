/** Ternary outcome returned by every workflow step. */
export type Outcome = 'pass' | 'fail' | 'cancel';

/** Persisted status of one step on the current or an earlier revision. */
type StepStatus = 'pending' | 'pass' | 'fail' | 'cancel';

/** Whether eligible steps execute concurrently or alphabetically one at a time. */
export type ExecutionMode = 'parallel' | 'sequential';

/** Overall lifecycle state of a workflow run. */
export type WorkflowStatus = 'running' | 'passed' | 'failed' | 'cancelled';

/** Static definition of one step inside a workflow graph. */
export type StepSpec = {
  readonly id: string;
  readonly dependsOn: ReadonlyArray<string>;
  readonly required: boolean;
};

/** Runtime record of one step inside a workflow state. */
export type StepRecord = {
  readonly id: string;
  readonly status: StepStatus;
  readonly revision: number;
};

/** Complete state of a single workflow execution. */
export type WorkflowState = {
  readonly status: WorkflowStatus;
  readonly revision: number;
  readonly round: number;
  readonly maxRounds: number;
  readonly steps: ReadonlyArray<StepRecord>;
};

/** Whether `stepId` has a passing record on the current `revision`. */
function hasPassedAtRevision(
  steps: ReadonlyArray<StepRecord>,
  stepId: string,
  revision: number,
): boolean {
  //@ verify
  //@ pure
  //@ ensures \result === exists(i: int, 0 <= i && i < steps.length && steps[i].id === stepId && steps[i].status === 'pass' && steps[i].revision === revision)
  return steps.some(
    (record) => record.id === stepId && record.status === 'pass' && record.revision === revision,
  );
}

/** Whether `stepId` is pending on the current `revision` (or stale from an older revision). */
function isPendingAtRevision(
  steps: ReadonlyArray<StepRecord>,
  stepId: string,
  revision: number,
): boolean {
  //@ verify
  //@ pure
  return steps.some(
    (record) => record.id === stepId && (record.status === 'pending' || record.revision < revision),
  );
}

/** Whether every prerequisite in `spec.dependsOn` has passed on `state.revision`. */
export function prerequisitesMet(spec: StepSpec, state: WorkflowState): boolean {
  //@ verify
  //@ pure
  //@ ensures \result === forall(i: int, 0 <= i && i < spec.dependsOn.length ==> hasPassedAtRevision(state.steps, spec.dependsOn[i], state.revision))
  return !spec.dependsOn.some((dep) => !hasPassedAtRevision(state.steps, dep, state.revision));
}

/** Whether every required step in `specs` has passed on `state.revision`. */
export function allRequiredPassed(specs: ReadonlyArray<StepSpec>, state: WorkflowState): boolean {
  //@ verify
  //@ pure
  //@ ensures \result === forall(i: int, 0 <= i && i < specs.length && specs[i].required ==> hasPassedAtRevision(state.steps, specs[i].id, state.revision))
  return !specs.some(
    (spec) => spec.required && !hasPassedAtRevision(state.steps, spec.id, state.revision),
  );
}

/** Whether `spec` may start now: workflow is running, step is pending at this revision and all prerequisites passed. */
export function isStepEligible(spec: StepSpec, state: WorkflowState): boolean {
  //@ verify
  //@ pure
  //@ ensures \result ==> state.status === 'running'
  //@ ensures \result ==> prerequisitesMet(spec, state)
  return (
    state.status === 'running' &&
    isPendingAtRevision(state.steps, spec.id, state.revision) &&
    prerequisitesMet(spec, state)
  );
}

/** The UTF-16 lexicographic order is total on distinct strings and transitive. */
function stringOrder(a: string, b: string, c: string): boolean {
  //@ verify
  //@ ensures a !== b && !(a < b) ==> b < a
  //@ ensures a < b && b < c ==> a < c
  //@ decreases a.length
  if (a.length > 0 && b.length > 0 && a[0] === b[0]) {
    if (c.length > 0 && b[0] === c[0]) {
      stringOrder(a.slice(1), b.slice(1), c.slice(1));
    } else {
      stringOrder(a.slice(1), b.slice(1), '');
    }
  }
  return true;
}

/** Inserts a new ID into a strictly sorted list. */
function insertSorted(sorted: ReadonlyArray<string>, id: string): string[] {
  //@ verify
  //@ requires forall(i: int, forall(j: int, 0 <= i && i < j && j < sorted.length ==> sorted[i] < sorted[j]))
  //@ requires !sorted.includes(id)
  //@ ensures \result.length === sorted.length + 1
  //@ ensures forall(i: int, forall(j: int, 0 <= i && i < j && j < \result.length ==> \result[i] < \result[j]))
  //@ ensures forall(value: string, \result.includes(value) === (sorted.includes(value) || value === id))
  let position = 0;
  let i = 0;
  while (i < sorted.length) {
    //@ invariant 0 <= position && position <= i && i <= sorted.length
    //@ invariant forall(j: int, 0 <= j && j < position ==> sorted[j] < id)
    //@ invariant forall(j: int, position <= j && j < i ==> id < sorted[j])
    //@ decreases sorted.length - i
    const current = sorted[i];
    if (current !== undefined) {
      if (position < i) {
        const firstAfter = sorted[position];
        if (firstAfter !== undefined) {
          //@ assert id < firstAfter && firstAfter < current
          stringOrder(id, firstAfter, current);
          //@ assert id < current
        }
      } else if (!(id < current)) {
        //@ assert id !== current
        stringOrder(id, current, '');
        //@ assert current < id
        position += 1;
      }
    }
    i += 1;
  }
  const out = [...sorted.slice(0, position), id, ...sorted.slice(position)];
  //@ assert forall(j: int, 0 <= j && j < position ==> out[j] === sorted[j])
  //@ assert out[position] === id
  //@ assert forall(j: int, position < j && j < out.length ==> out[j] === sorted[j - 1])
  return out;
}

/** Whether an eligible spec for the given ID occurs within the scanned prefix. */
function eligibleInPrefix(
  specs: ReadonlyArray<StepSpec>,
  state: WorkflowState,
  id: string,
  count: number,
): boolean {
  //@ verify
  //@ pure
  //@ requires 0 <= count && count <= specs.length
  //@ ensures \result === exists(i: int, 0 <= i && i < count && specs[i].id === id && isStepEligible(specs[i], state))
  return specs.slice(0, count).some((spec) => spec.id === id && isStepEligible(spec, state));
}

/** Returns eligible step IDs sorted alphabetically; sequential mode returns at most the first step. */
export function eligibleStepIds(
  specs: ReadonlyArray<StepSpec>,
  state: WorkflowState,
  mode: ExecutionMode,
): string[] {
  //@ verify
  //@ requires forall(i: int, forall(j: int, 0 <= i && i < j && j < specs.length ==> specs[i].id !== specs[j].id))
  //@ ensures state.status !== 'running' ==> \result.length === 0
  //@ ensures forall(id: string, \result.includes(id) ==> eligibleInPrefix(specs, state, id, specs.length))
  //@ ensures forall(i: int, forall(j: int, 0 <= i && i < j && j < \result.length ==> \result[i] < \result[j]))
  //@ ensures mode === 'sequential' ==> \result.length <= 1
  if (state.status !== 'running') {
    return [];
  }
  let sorted: string[] = [];
  let i = 0;
  while (i < specs.length) {
    //@ invariant 0 <= i && i <= specs.length
    //@ invariant forall(j: int, forall(k: int, 0 <= j && j < k && k < sorted.length ==> sorted[j] < sorted[k]))
    //@ invariant forall(id: string, sorted.includes(id) ==> eligibleInPrefix(specs, state, id, i))
    //@ decreases specs.length - i
    const spec = specs[i];
    if (spec !== undefined && isStepEligible(spec, state)) {
      //@ assert !eligibleInPrefix(specs, state, spec.id, i)
      //@ assert eligibleInPrefix(specs, state, spec.id, i + 1)
      sorted = insertSorted(sorted, spec.id);
    }
    i += 1;
  }
  if (mode === 'sequential') {
    const first = sorted[0];
    return first === undefined ? [] : [first];
  }
  return sorted;
}

/** Updates the record of `stepId` to `status` at `revision`. */
function setStepStatus(
  steps: ReadonlyArray<StepRecord>,
  stepId: string,
  status: StepStatus,
  revision: number,
): StepRecord[] {
  //@ verify
  //@ ensures \result.length === steps.length
  //@ ensures forall(i: int, 0 <= i && i < steps.length && steps[i].id !== stepId ==> \result[i] === steps[i])
  const next: StepRecord[] = [];
  let i = 0;
  while (i < steps.length) {
    //@ invariant 0 <= i && i <= steps.length
    //@ invariant next.length === i
    //@ invariant forall(j: int, 0 <= j && j < i && steps[j].id !== stepId ==> next[j] === steps[j])
    //@ decreases steps.length - i
    const record = steps[i];
    if (record !== undefined) {
      if (record.id === stepId) {
        next.push({ id: record.id, status, revision });
      } else {
        next.push(record);
      }
    }
    i += 1;
  }
  return next;
}

/** Resets every step to `pending` at `revision`, clearing stale passes after rework. */
function resetStepsForRevision(steps: ReadonlyArray<StepRecord>, revision: number): StepRecord[] {
  //@ verify
  //@ ensures \result.length === steps.length
  //@ ensures forall(i: int, 0 <= i && i < \result.length ==> \result[i].status === 'pending' && \result[i].revision === revision)
  const next: StepRecord[] = [];
  let i = 0;
  while (i < steps.length) {
    //@ invariant 0 <= i && i <= steps.length
    //@ invariant next.length === i
    //@ invariant forall(j: int, 0 <= j && j < i ==> next[j].status === 'pending' && next[j].revision === revision)
    //@ decreases steps.length - i
    const record = steps[i];
    if (record !== undefined) {
      next.push({ id: record.id, status: 'pending', revision });
    }
    i += 1;
  }
  return next;
}

/** Creates the initial running workflow state for `specs` with bounded `maxRounds`. */
export function initialWorkflowState(
  specs: ReadonlyArray<StepSpec>,
  maxRounds: number,
): WorkflowState {
  //@ verify
  //@ requires maxRounds >= 1
  //@ ensures \result.status === 'running'
  //@ ensures \result.revision === 1
  //@ ensures \result.round === 1
  //@ ensures \result.maxRounds === maxRounds
  //@ ensures \result.round <= \result.maxRounds
  //@ ensures \result.steps.length === specs.length
  const steps: StepRecord[] = [];
  let i = 0;
  while (i < specs.length) {
    //@ invariant 0 <= i && i <= specs.length
    //@ invariant steps.length === i
    //@ decreases specs.length - i
    const spec = specs[i];
    if (spec !== undefined) {
      steps.push({ id: spec.id, status: 'pending', revision: 1 });
    }
    i += 1;
  }
  return {
    status: 'running',
    revision: 1,
    round: 1,
    maxRounds,
    steps,
  };
}

/** Remaining rework rounds before the workflow must terminate. */
export function remainingRounds(state: WorkflowState): number {
  //@ verify
  //@ pure
  //@ requires state.round >= 1 && state.round <= state.maxRounds
  //@ ensures \result >= 0
  //@ ensures \result === state.maxRounds - state.round
  return state.maxRounds - state.round;
}

/**
 * Applies one step's ternary outcome (`pass`, `fail`, `cancel`) to `state`.
 *
 * Proves:
 * - Finished states (`passed`, `failed`, `cancelled`) are absorbing.
 * - `cancel` transitions immediately to `cancelled`.
 * - `passed` requires every required step to have passed at the current revision.
 * - `fail` either advances to a new round and revision with all steps reset to `pending`,
 *   strictly reducing `maxRounds - round`, or terminates as `failed` at `maxRounds`.
 */
export function applyStepOutcome(
  specs: ReadonlyArray<StepSpec>,
  state: WorkflowState,
  stepId: string,
  outcome: Outcome,
): WorkflowState {
  //@ verify
  //@ requires state.round >= 1 && state.round <= state.maxRounds
  //@ ensures state.status !== 'running' ==> \result === state
  //@ ensures state.status === 'running' && outcome === 'cancel' ==> \result.status === 'cancelled'
  //@ ensures \result.round >= state.round && \result.round <= \result.maxRounds
  //@ ensures \result.maxRounds === state.maxRounds
  //@ ensures outcome === 'pass' && exists(i: int, 0 <= i && i < specs.length && specs[i].id === stepId && !isStepEligible(specs[i], state)) ==> \result === state
  //@ ensures outcome === 'pass' && !exists(i: int, 0 <= i && i < specs.length && specs[i].id === stepId && isStepEligible(specs[i], state)) ==> \result === state
  //@ ensures \result.status === 'passed' && state.status === 'running' ==> allRequiredPassed(specs, \result)
  //@ ensures state.status === 'running' && outcome === 'fail' && state.round < state.maxRounds ==> \result.status === 'running' && \result.round === state.round + 1 && \result.revision === state.revision + 1 && forall(i: int, 0 <= i && i < \result.steps.length ==> \result.steps[i].status === 'pending' && \result.steps[i].revision === \result.revision)
  //@ ensures state.status === 'running' && outcome === 'fail' && state.round >= state.maxRounds ==> \result.status === 'failed'
  if (state.status !== 'running') {
    return state;
  }
  if (outcome === 'cancel') {
    return {
      status: 'cancelled',
      revision: state.revision,
      round: state.round,
      maxRounds: state.maxRounds,
      steps: setStepStatus(state.steps, stepId, 'cancel', state.revision),
    };
  }
  if (outcome === 'fail') {
    if (state.round < state.maxRounds) {
      const nextRevision = state.revision + 1;
      return {
        status: 'running',
        revision: nextRevision,
        round: state.round + 1,
        maxRounds: state.maxRounds,
        steps: resetStepsForRevision(state.steps, nextRevision),
      };
    }
    return {
      status: 'failed',
      revision: state.revision,
      round: state.round,
      maxRounds: state.maxRounds,
      steps: setStepStatus(state.steps, stepId, 'fail', state.revision),
    };
  }
  if (
    !eligibleInPrefix(specs, state, stepId, specs.length) ||
    specs.some((spec) => spec.id === stepId && !isStepEligible(spec, state))
  ) {
    return state;
  }
  const updated: WorkflowState = {
    status: 'running',
    revision: state.revision,
    round: state.round,
    maxRounds: state.maxRounds,
    steps: setStepStatus(state.steps, stepId, 'pass', state.revision),
  };
  if (allRequiredPassed(specs, updated)) {
    return {
      status: 'passed',
      revision: updated.revision,
      round: updated.round,
      maxRounds: updated.maxRounds,
      steps: updated.steps,
    };
  }
  return updated;
}

/** Stops a running workflow when its rework handler cannot prepare the next round. */
export function stopAfterRework(state: WorkflowState, outcome: 'fail' | 'cancel'): WorkflowState {
  //@ verify
  //@ pure
  //@ requires state.round <= state.maxRounds
  //@ ensures state.status !== 'running' ==> \result === state
  //@ ensures state.status === 'running' ==> \result.status === (outcome === 'fail' ? 'failed' : 'cancelled')
  //@ ensures \result.round <= \result.maxRounds
  if (state.status !== 'running') {
    return state;
  }
  return { ...state, status: outcome === 'fail' ? 'failed' : 'cancelled' };
}
