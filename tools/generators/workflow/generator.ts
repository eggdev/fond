import path from 'node:path';

import type { Tree } from '@nx/devkit';
import * as RenderTs from '@tools/generators/workflow/render.ts';
import type { WorkflowConfigInput } from '@tools/generators/workflow/render.ts';

export type WorkflowOptions = {
  readonly name: string;
  readonly description?: string;
  readonly execution?: 'parallel' | 'sequential';
  readonly maxRounds?: number;
  readonly step?: string;
  readonly agent?: string;
  readonly command?: ReadonlyArray<string>;
};

/** Writes a new LemmaScript-verified `factory/workflows/<name>.machine.ts` and registers it in `LemmaScript-files.txt`. */
export function addWorkflow(tree: Tree, options: WorkflowOptions): string {
  const workflowName = options.name.trim();
  const initialStep = (options.step ?? 'run').trim();
  const execution = options.execution ?? 'parallel';
  const maxRounds = options.maxRounds ?? 2;
  RenderTs.assertKebab(workflowName, 'Workflow name');
  RenderTs.assertKebab(initialStep, 'Step name');
  if (!Number.isInteger(maxRounds) || maxRounds < 1) {
    throw new Error(`maxRounds must be an integer >= 1. Got ${maxRounds}.`);
  }
  const root = RenderTs.workflowFactoryRoot(tree);
  const machinePath = path.posix.join(root, 'workflows', `${workflowName}.machine.ts`);
  if (tree.exists(machinePath)) {
    throw new Error(`${machinePath} already exists. Choose another name or use workflow-step.`);
  }
  const binding = RenderTs.runnableBinding(tree, root, options.agent, options.command);
  const config: WorkflowConfigInput = {
    name: workflowName,
    description: options.description?.trim() || `Verified factory workflow for ${workflowName}.`,
    execution,
    maxRounds,
    steps: [
      {
        id: initialStep,
        dependsOn: [],
        required: true,
        ...binding,
        prompt: `Execute step ${initialStep} for ${workflowName}. Return WORKFLOW_OUTCOME: pass, fail or cancel.`,
      },
    ],
  };
  const source = RenderTs.renderWorkflowMachine(config);
  RenderTs.ensureInProofManifest(tree, machinePath, true);
  tree.write(machinePath, source);
  return machinePath;
}

/** Creates a verified factory workflow and regenerates its Dafny proof artifacts. */
export function workflowGenerator(tree: Tree, options: WorkflowOptions) {
  const machinePath = addWorkflow(tree, options);
  return RenderTs.afterWorkflowWrite(tree, machinePath);
}
