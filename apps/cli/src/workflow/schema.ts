import { Result, Schema } from 'effect';

import { namePattern } from '@/factory/common';
import type { ExecutionMode, StepSpec } from '@/workflow/kernel.machine';

const kebab = new RegExp(namePattern, 'u');

const StepSpecSchema = Schema.Struct({
  id: Schema.String.check(Schema.isPattern(kebab)),
  dependsOn: Schema.Array(Schema.String.check(Schema.isPattern(kebab))),
  required: Schema.Boolean,
});

const StepBindingSchema = Schema.Struct({
  description: Schema.optional(Schema.String.check(Schema.isMinLength(1))),
  agent: Schema.optional(Schema.String.check(Schema.isPattern(kebab))),
  skill: Schema.optional(Schema.String.check(Schema.isPattern(kebab))),
  command: Schema.optional(
    Schema.Array(Schema.String.check(Schema.isMinLength(1))).check(Schema.isMinLength(1)),
  ),
  prompt: Schema.optional(Schema.String.check(Schema.isMinLength(1))),
});

export type WorkflowStepDefinition = StepSpec & typeof StepBindingSchema.Type;

const WorkflowGraphSchema = Schema.Struct({
  name: Schema.String.check(Schema.isPattern(kebab)),
  execution: Schema.Literals(['parallel', 'sequential']),
  maxRounds: Schema.Number.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(1)),
  steps: Schema.Array(StepSpecSchema),
});

const WorkflowBindingsSchema = Schema.Struct({
  description: Schema.String.check(Schema.isMinLength(1)),
  onFailAgent: Schema.optional(Schema.String.check(Schema.isPattern(kebab))),
  steps: Schema.Record(Schema.String, StepBindingSchema),
});

export type WorkflowDefinition<StepIds extends string = string> = {
  readonly name: string;
  readonly description: string;
  readonly execution: ExecutionMode;
  readonly maxRounds: number;
  readonly onFailAgent?: string | undefined;
  readonly steps: ReadonlyArray<WorkflowStepDefinition & StepSpec & { readonly id: StepIds }>;
};

export type WorkflowValidationProblem = {
  readonly key: string;
  readonly reason: string;
};

/** Detects cycles in a workflow step dependency graph using three-color DFS. */
function findCycle(steps: ReadonlyArray<StepSpec>): string[] {
  const byId = new Map(steps.map((step) => [step.id, step]));
  const color = new Map<string, 'visiting' | 'visited'>();
  const stack: string[] = [];

  function visit(id: string): string[] {
    color.set(id, 'visiting');
    stack.push(id);
    const step = byId.get(id);
    for (const dep of step?.dependsOn ?? []) {
      const state = color.get(dep);
      if (state === 'visiting') {
        const start = stack.indexOf(dep);
        return [...stack.slice(start), dep];
      }
      if (state === undefined && byId.has(dep)) {
        const cycle = visit(dep);
        if (cycle.length > 0) {
          return cycle;
        }
      }
    }
    stack.pop();
    color.set(id, 'visited');
    return [];
  }

  for (const step of steps) {
    if (!color.has(step.id)) {
      const cycle = visit(step.id);
      if (cycle.length > 0) {
        return cycle;
      }
    }
  }
  return [];
}

function checkBindings(
  seen: Set<string>,
  bindings: typeof WorkflowBindingsSchema.Type.steps,
  problems: WorkflowValidationProblem[],
) {
  for (const id of seen) {
    const binding = Object.hasOwn(bindings, id) ? bindings[id] : undefined;
    if (!binding) {
      problems.push({ key: `workflowBindings.steps.${id}`, reason: 'Missing step binding.' });
    } else if (binding.agent === undefined && binding.command === undefined) {
      problems.push({
        key: `workflowBindings.steps.${id}`,
        reason: 'A step binding must declare an agent or a command.',
      });
    }
  }
  for (const id of Object.keys(bindings)) {
    if (!seen.has(id)) {
      problems.push({
        key: `workflowBindings.steps.${id}`,
        reason: 'No matching step in workflowSpec().',
      });
    }
  }
}

/**
 * Decodes and validates a workflow's single canonical configuration.
 * Checks schema shape, optional filename match, unique IDs, valid prerequisites,
 * at least one required step and acyclicity.
 */
export function validateWorkflowConfig(
  graph: unknown,
  bindings: unknown,
  expectedName?: string,
): { readonly config?: WorkflowDefinition; readonly problems: WorkflowValidationProblem[] } {
  const strict = { onExcessProperty: 'error' } as const;
  const graphResult = Schema.decodeUnknownResult(WorkflowGraphSchema, strict)(graph);
  if (Result.isFailure(graphResult)) {
    return { problems: [{ key: 'workflowSpec', reason: String(graphResult.failure) }] };
  }
  const bindingResult = Schema.decodeUnknownResult(WorkflowBindingsSchema, strict)(bindings);
  if (Result.isFailure(bindingResult)) {
    return { problems: [{ key: 'workflowBindings', reason: String(bindingResult.failure) }] };
  }
  const decoded = graphResult.success;
  const metadata = bindingResult.success;
  const problems: WorkflowValidationProblem[] = [];
  if (expectedName !== undefined && decoded.name !== expectedName) {
    problems.push({
      key: 'name',
      reason: `Expected workflow name "${expectedName}" to match ${expectedName}.machine.ts, got "${decoded.name}".`,
    });
  }
  if (decoded.steps.length === 0) {
    problems.push({ key: 'steps', reason: 'A workflow must declare at least 1 step.' });
  } else if (!decoded.steps.some((step) => step.required)) {
    problems.push({ key: 'steps', reason: 'A workflow must declare at least 1 required step.' });
  }
  const seen = new Set<string>();
  for (const [index, step] of decoded.steps.entries()) {
    if (seen.has(step.id)) {
      problems.push({
        key: `steps[${index}].id`,
        reason: `"${step.id}" is declared more than once.`,
      });
    }
    seen.add(step.id);
  }
  for (const [index, step] of decoded.steps.entries()) {
    for (const [depIndex, dep] of step.dependsOn.entries()) {
      if (dep === step.id) {
        problems.push({
          key: `steps[${index}].dependsOn[${depIndex}]`,
          reason: `Step "${step.id}" cannot depend on itself.`,
        });
      } else if (!seen.has(dep)) {
        problems.push({
          key: `steps[${index}].dependsOn[${depIndex}]`,
          reason: `Unknown prerequisite step "${dep}".`,
        });
      }
    }
  }
  checkBindings(seen, metadata.steps, problems);
  const cycle = findCycle(decoded.steps);
  if (cycle.length > 0) {
    problems.push({
      key: 'steps',
      reason: `Step dependencies form a cycle: ${cycle.join(' -> ')}.`,
    });
  }
  if (problems.length > 0) {
    return { problems };
  }
  return {
    config: {
      ...decoded,
      description: metadata.description,
      onFailAgent: metadata.onFailAgent,
      steps: decoded.steps.map((step) => ({ ...metadata.steps[step.id], ...step })),
    },
    problems: [],
  };
}
