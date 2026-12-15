import { Data, Effect } from 'effect';

import type { Pull } from '@/agent/prompt';
import * as KernelMachine from '@/workflow/kernel.machine';
import type {
  ExecutionMode,
  Outcome,
  StepRecord,
  WorkflowState,
  WorkflowStatus,
} from '@/workflow/kernel.machine';
import type { WorkflowDefinition } from '@/workflow/schema';

/** Structured result returned by one workflow step handler. */
export type StepOutcomeResult = {
  readonly outcome: Outcome;
  readonly note?: string;
};

/** Context passed into each workflow step handler. */
type StepContext = {
  readonly workflow: string;
  readonly stepId: string;
  readonly revision: number;
  readonly round: number;
  readonly maxRounds: number;
  readonly root: string;
  readonly issue?: string;
  readonly ticket?: string;
  readonly pr?: number;
  readonly headSha?: string;
  readonly pull?: Pull;
};

/** Effect handler that executes one workflow step and returns a ternary outcome. */
export type StepHandler<E = never, R = never> = (
  context: StepContext,
) => Effect.Effect<StepOutcomeResult, E, R>;

/** Exhaustive typed handler map keyed by every step ID in a workflow. */
export type StepHandlerMap<StepIds extends string, E = never, R = never> = Readonly<
  globalThis.Record<StepIds, StepHandler<E, R>>
>;

/** One recorded step execution in a workflow run trace. */
type WorkflowTraceEntry = {
  readonly stepId: string;
  readonly revision: number;
  readonly round: number;
  readonly outcome: Outcome;
  readonly note?: string;
  readonly headSha?: string;
};

/** Complete structured result returned after a workflow terminates. */
export type WorkflowRunResult = {
  readonly workflow: string;
  readonly execution: ExecutionMode;
  readonly status: WorkflowStatus;
  readonly revision: number;
  readonly round: number;
  readonly maxRounds: number;
  readonly headSha?: string;
  readonly steps: ReadonlyArray<StepRecord>;
  readonly trace: ReadonlyArray<WorkflowTraceEntry>;
};

/** Raised when the workflow runtime stalls or lacks a registered step handler. */
export class WorkflowRunError extends Data.TaggedError('WorkflowRunError')<{
  readonly kind: 'stalled' | 'missing-handler' | 'missing-pull-reader';
  readonly workflow: string;
  readonly stepId?: string;
  readonly revision: number;
  readonly round: number;
  readonly message: string;
}> {}

/** Priority order when applying a batch of parallel step results deterministically. */
const outcomeOrder: globalThis.Record<Outcome, number> = {
  cancel: 0,
  fail: 1,
  pass: 2,
};

export type RunWorkflowOptions<StepIds extends string, E = never, R = never> = {
  readonly definition: WorkflowDefinition<StepIds>;
  readonly handlers: StepHandlerMap<StepIds, E, R>;
  readonly root: string;
  readonly execution?: ExecutionMode;
  readonly issue?: string;
  readonly ticket?: string;
  readonly pr?: number;
  readonly readRoundPull?: (pr: number) => Effect.Effect<Pull, E, R>;
  readonly onRoundReset?: (
    context: StepContext,
    previousRound: ReadonlyArray<WorkflowTraceEntry>,
  ) => Effect.Effect<StepOutcomeResult, E, R>;
  readonly onStep?: (entry: WorkflowTraceEntry) => Effect.Effect<void>;
};

function roundContext(
  options: Pick<RunWorkflowOptions<string>, 'definition' | 'root' | 'issue' | 'ticket' | 'pr'>,
  state: WorkflowState,
  pull: Pull | undefined,
): Omit<StepContext, 'stepId'> {
  const { definition, root, issue, ticket, pr } = options;
  return {
    workflow: definition.name,
    revision: state.revision,
    round: state.round,
    maxRounds: state.maxRounds,
    root,
    ...(issue === undefined ? {} : { issue }),
    ...(ticket === undefined ? {} : { ticket }),
    ...(pr === undefined ? {} : { pr }),
    ...(pull === undefined ? {} : { pull, headSha: pull.head }),
  };
}

function codeUnitOrder(a: string, b: string) {
  if (a < b) {
    return -1;
  }
  return a > b ? 1 : 0;
}

/**
 * Executes a verified workflow definition using Effect.
 *
 * Eligible steps come from the LemmaScript-proven `eligibleStepIds` kernel:
 * - `parallel` (default): runs all eligible steps concurrently via Effect fibers.
 * - `sequential`: runs the alphabetically first eligible step one at a time.
 *
 * Every transition passes through the LemmaScript-proven `applyStepOutcome` kernel.
 */
export function runWorkflow<StepIds extends string, E = never, R = never>(
  options: RunWorkflowOptions<StepIds, E, R>,
): Effect.Effect<WorkflowRunResult, E | WorkflowRunError, R> {
  return Effect.gen(function* () {
    const { definition, handlers, pr, onStep, onRoundReset, readRoundPull } = options;
    const execution = options.execution ?? definition.execution;
    let state: WorkflowState = KernelMachine.initialWorkflowState(
      definition.steps,
      definition.maxRounds,
    );
    const trace: WorkflowTraceEntry[] = [];

    if (pr !== undefined && !readRoundPull) {
      return yield* new WorkflowRunError({
        kind: 'missing-pull-reader',
        workflow: definition.name,
        revision: state.revision,
        round: state.round,
        message: 'A PR workflow needs a PR reader to pin each round to a commit.',
      });
    }

    let pull: Pull | undefined;
    let pinnedRound = 0;
    while (state.status === 'running') {
      if (pr !== undefined && readRoundPull && pinnedRound !== state.round) {
        // The kernel already advanced the revision and cleared prior results on reset.
        pull = yield* readRoundPull(pr);
        pinnedRound = state.round;
      }
      const eligible = KernelMachine.eligibleStepIds(definition.steps, state, execution);
      if (eligible.length === 0) {
        return yield* new WorkflowRunError({
          kind: 'stalled',
          workflow: definition.name,
          revision: state.revision,
          round: state.round,
          message: `Workflow "${definition.name}" stalled at round ${state.round}, revision ${state.revision} with no eligible steps.`,
        });
      }

      const currentRevision = state.revision;
      const currentRound = state.round;
      const concurrency = execution === 'parallel' ? 'unbounded' : 1;

      const baseContext = roundContext(options, state, pull);
      const record = (stepId: string, result: StepOutcomeResult) => {
        const entry: WorkflowTraceEntry = {
          stepId,
          revision: currentRevision,
          round: currentRound,
          ...result,
          ...(baseContext.headSha === undefined ? {} : { headSha: baseContext.headSha }),
        };
        return onStep ? Effect.as(onStep(entry), entry) : Effect.succeed(entry);
      };

      const batch = yield* Effect.forEach(
        eligible,
        (stepId) =>
          Effect.gen(function* () {
            const handler = handlers[stepId as StepIds];
            if (handler === undefined) {
              return yield* new WorkflowRunError({
                kind: 'missing-handler',
                workflow: definition.name,
                stepId,
                revision: currentRevision,
                round: currentRound,
                message: `No handler registered for step "${stepId}" in workflow "${definition.name}".`,
              });
            }
            const result = yield* handler({ ...baseContext, stepId });
            return yield* record(stepId, result);
          }),
        { concurrency },
      );

      trace.push(...batch);

      // Apply batch results deterministically: cancel > fail > pass, then alphabetical by stepId.
      const ordered = batch.toSorted(
        (a, b) =>
          outcomeOrder[a.outcome] - outcomeOrder[b.outcome] || codeUnitOrder(a.stepId, b.stepId),
      );
      for (const entry of ordered) {
        state = KernelMachine.applyStepOutcome(
          definition.steps,
          state,
          entry.stepId,
          entry.outcome,
        );
        if (state.status !== 'running' || state.revision !== currentRevision) {
          break;
        }
      }
      if (state.status === 'running' && state.round > currentRound && definition.onFailAgent) {
        const stepId = 'round-rework';
        if (!onRoundReset) {
          return yield* new WorkflowRunError({
            kind: 'missing-handler',
            workflow: definition.name,
            stepId,
            revision: currentRevision,
            round: currentRound,
            message: `No rework handler registered for agent "${definition.onFailAgent}".`,
          });
        }
        const previousRound = trace.filter((entry) => entry.round === currentRound);
        const rework = yield* onRoundReset({ ...baseContext, stepId }, previousRound);
        trace.push(yield* record(stepId, rework));
        if (rework.outcome !== 'pass') {
          state = KernelMachine.stopAfterRework(state, rework.outcome);
        }
      }
    }

    return {
      workflow: definition.name,
      execution,
      status: state.status,
      revision: state.revision,
      round: state.round,
      maxRounds: state.maxRounds,
      ...(pull === undefined ? {} : { headSha: pull.head }),
      steps: state.steps,
      trace,
    };
  });
}
