import { Data, Effect } from 'effect';

import * as Prompt from '@/agent/prompt';
import { runAgent } from '@/agent/run';
import type { Gh } from '@/doctor/remote';
import type { Outcome } from '@/workflow/kernel.machine';
import type { StepHandler, StepHandlerMap, StepOutcomeResult } from '@/workflow/runner';
import type { WorkflowDefinition, WorkflowStepDefinition } from '@/workflow/schema';

/** Raised when executing a workflow step command or agent fails unexpectedly. */
export class StepExecutionError extends Data.TaggedError('StepExecutionError')<{
  readonly stepId: string;
  readonly message: string;
}> {}

/** Commands may fall back to their exit code. Agents must report an explicit outcome. */
export function parseStepOutcome(
  stdout: string,
  exitCode: number,
  requireMarker = false,
): StepOutcomeResult {
  if (requireMarker && exitCode !== 0) {
    return { outcome: 'fail' };
  }
  const markers = [
    ...stdout.matchAll(
      /^WORKFLOW_OUTCOME:[ \t]*(pass|fail|cancel)(?:[ \t]+([^\r\n]*))?[ \t]*$/gimu,
    ),
  ];
  const marker = markers.at(-1);
  if (marker) {
    const outcome = marker[1]?.toLowerCase() as Outcome;
    const note = marker[2]?.trim();
    return note ? { outcome, note } : { outcome };
  }
  return requireMarker
    ? { outcome: 'fail', note: 'Agent did not report WORKFLOW_OUTCOME.' }
    : { outcome: exitCode === 0 ? 'pass' : 'fail' };
}

export type HandlerBuilderOptions = {
  readonly factoryRoot: string;
  readonly projectRoot: string;
  readonly dryRun?: boolean;
  readonly gh?: Gh;
  readonly repo?: string;
  readonly env?: globalThis.Record<string, string | undefined>;
};

function commandHandler(
  step: WorkflowStepDefinition,
  env: globalThis.Record<string, string | undefined>,
): StepHandler<StepExecutionError> {
  return (context) =>
    Effect.tryPromise({
      try: async () => {
        const cmd = step.command;
        if (!cmd || cmd.length === 0) {
          throw new Error(`Step "${step.id}" has an empty command.`);
        }
        const proc = Bun.spawn([...cmd], {
          cwd: context.root,
          env: {
            ...env,
            CLUTCH_WORKFLOW: context.workflow,
            CLUTCH_WORKFLOW_STEP: context.stepId,
            CLUTCH_WORKFLOW_ROUND: String(context.round),
            CLUTCH_WORKFLOW_REVISION: String(context.revision),
            ...(context.issue === undefined ? {} : { CLUTCH_ISSUE: context.issue }),
            ...(context.ticket === undefined ? {} : { CLUTCH_TICKET: context.ticket }),
            ...(context.pr === undefined ? {} : { CLUTCH_PR: String(context.pr) }),
            ...(context.headSha === undefined ? {} : { CLUTCH_WORKFLOW_HEAD_SHA: context.headSha }),
          },
          stdout: 'pipe',
          stderr: 'inherit',
        });
        const [stdout, exitCode] = await Promise.all([
          new Response(proc.stdout).text(),
          proc.exited,
        ]);
        return parseStepOutcome(stdout, exitCode);
      },
      catch: (error) =>
        new StepExecutionError({
          stepId: step.id,
          message: error instanceof Error ? error.message : String(error),
        }),
    });
}

function agentHandler(
  step: Pick<WorkflowStepDefinition, 'agent' | 'skill' | 'prompt'>,
  options: HandlerBuilderOptions,
  rework = false,
): StepHandler<StepExecutionError> {
  return (context) =>
    Effect.tryPromise({
      try: async () => {
        const agentName = step.agent;
        if (!agentName) {
          throw new Error(`Step "${context.stepId}" has no agent configured.`);
        }
        const agent = await Prompt.loadAgent(options.factoryRoot, options.projectRoot, agentName);
        const issue = context.issue
          ? await Prompt.readIssueFile(options.projectRoot, context.issue)
          : undefined;
        const ticket = context.ticket
          ? await Prompt.readTicketRecord(options.projectRoot, context.ticket)
          : undefined;
        const { pull } = context;
        const basePrompt = Prompt.buildPrompt(agent, {
          ...(issue === undefined ? {} : { issue }),
          ...(ticket === undefined ? {} : { ticket }),
          ...(pull === undefined ? {} : { pull }),
        });
        const stepHeader = [
          `## Workflow step: ${context.workflow}/${context.stepId} (round ${context.round}/${context.maxRounds}, revision ${context.revision})`,
          step.skill ? `Use skill: ${step.skill}` : '',
          step.prompt ?? '',
          context.headSha
            ? `Use the pinned PR head \`${context.headSha}\` for this step. ${rework ? 'Use it as the starting point for rework.' : 'Use the exact commit for diffs, checks, and stage markers. Do not resolve the PR head again.'}`
            : '',
          'End your final response with one standalone line: WORKFLOW_OUTCOME: pass, WORKFLOW_OUTCOME: fail, or WORKFLOW_OUTCOME: cancel. You may add a short note on that line.',
        ]
          .filter(Boolean)
          .join('\n\n');
        const { stdout, exitCode } = await runAgent({
          agent,
          prompt: `${stepHeader}\n\n${basePrompt}`,
          root: context.root,
          env: options.env ?? process.env,
          captureOutput: true,
        });
        return parseStepOutcome(stdout, exitCode, true);
      },
      catch: (error) =>
        new StepExecutionError({
          stepId: context.stepId,
          message: error instanceof Error ? error.message : String(error),
        }),
    });
}

/** Builds default Effect handlers for every step in `definition`. */
export function buildDefaultHandlers(
  definition: WorkflowDefinition,
  options: HandlerBuilderOptions,
): StepHandlerMap<string, StepExecutionError> {
  const entries = definition.steps.map((step): [string, StepHandler<StepExecutionError>] => {
    if (options.dryRun) {
      return [step.id, () => Effect.succeed({ outcome: 'pass', note: 'dry-run' })];
    }
    if (step.command && step.command.length > 0) {
      return [step.id, commandHandler(step, options.env ?? process.env)];
    }
    if (step.agent) {
      return [step.id, agentHandler(step, options)];
    }
    return [
      step.id,
      () =>
        Effect.fail(
          new StepExecutionError({
            stepId: step.id,
            message: `Step "${step.id}" in workflow "${definition.name}" defines neither an \`agent\` nor a \`command\`. Supply a custom handler or run with --dry-run.`,
          }),
        ),
    ];
  });
  return Object.fromEntries(entries);
}

export function buildWorkflowHooks(definition: WorkflowDefinition, options: HandlerBuilderOptions) {
  const { gh, repo, dryRun } = options;
  const { onFailAgent } = definition;
  return {
    ...(gh && repo
      ? {
          readRoundPull: (pr: number) =>
            Effect.tryPromise({
              try: () => Prompt.readPull(gh, repo, pr),
              catch: (error) =>
                new StepExecutionError({
                  stepId: 'read-pr',
                  message: error instanceof Error ? error.message : String(error),
                }),
            }),
        }
      : {}),
    ...(onFailAgent === undefined
      ? {}
      : {
          onRoundReset: (
            context: Parameters<StepHandler>[0],
            previousRound: ReadonlyArray<{
              stepId: string;
              outcome: Outcome;
              note?: string;
            }>,
          ) => {
            if (dryRun) {
              return Effect.succeed({ outcome: 'pass' as const, note: 'dry-run' });
            }
            const feedback = previousRound
              .filter((entry) => entry.outcome === 'fail')
              .map((entry) => `- ${entry.stepId}: ${entry.note ?? 'failed without a note'}`)
              .join('\n');
            return agentHandler(
              {
                agent: onFailAgent,
                prompt: [
                  'Address the failed checks from this round. If reviewing a PR, deliver the fixes to its branch before the next round.',
                  feedback,
                ].join('\n'),
              },
              options,
              true,
            )(context);
          },
        }),
  };
}
