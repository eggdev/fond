import path from 'node:path';

import type { Tree } from '@nx/devkit';
import * as RenderTs from '@tools/generators/workflow/render.ts';
import type { WorkflowStepInput } from '@tools/generators/workflow/render.ts';

export type WorkflowStepOptions = {
  readonly workflow: string;
  readonly step: string;
  readonly dependsOn?: string;
  readonly required?: boolean;
  readonly agent?: string;
  readonly command?: ReadonlyArray<string>;
  readonly skill?: string;
  readonly prompt?: string;
};

/**
 * Adds a step to an existing `factory/workflows/<workflow>.machine.ts` in place,
 * updating the single canonical state machine, LemmaScript completion postconditions
 * and `LemmaScript-files.txt`.
 */
export function addWorkflowStep(tree: Tree, options: WorkflowStepOptions): string {
  const workflowName = options.workflow.trim();
  const stepId = options.step.trim();
  RenderTs.assertKebab(workflowName, 'Workflow name');
  RenderTs.assertKebab(stepId, 'Step name');

  const root = RenderTs.workflowFactoryRoot(tree);
  const machinePath = path.posix.join(root, 'workflows', `${workflowName}.machine.ts`);
  const source = tree.read(machinePath, 'utf-8');
  if (source === null) {
    throw new Error(
      `${machinePath} does not exist. Run \`nx g @tools/generators:workflow ${workflowName}\` first.`,
    );
  }
  const config = RenderTs.parseWorkflowConfigSource(source, machinePath);
  const existingIds = new Set(config.steps.map((s) => s.id));
  if (existingIds.has(stepId)) {
    throw new Error(`Workflow "${workflowName}" already declares step "${stepId}".`);
  }
  const dependsOn = [
    ...new Set(
      (options.dependsOn ?? '')
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean),
    ),
  ];
  for (const dep of dependsOn) {
    RenderTs.assertKebab(dep, 'Prerequisite step');
    if (dep === stepId) {
      throw new Error(`Step "${stepId}" cannot depend on itself.`);
    }
    if (!existingIds.has(dep)) {
      throw new Error(
        `Prerequisite step "${dep}" does not exist in workflow "${workflowName}". Known steps: ${[...existingIds].join(', ')}.`,
      );
    }
  }
  const binding = RenderTs.runnableBinding(tree, root, options.agent, options.command);
  const skill = options.skill?.trim();
  if (skill) {
    RenderTs.assertKebab(skill, 'Skill name');
  }
  const prompt = options.prompt?.trim();
  const newStep: WorkflowStepInput = {
    id: stepId,
    dependsOn,
    required: options.required ?? true,
    ...binding,
    ...(skill ? { skill } : {}),
    ...(prompt
      ? { prompt }
      : {
          prompt: `Execute step ${stepId} for ${workflowName}. Return WORKFLOW_OUTCOME: pass, fail or cancel.`,
        }),
  };

  const updated = RenderTs.extendWorkflowSource(source, machinePath, newStep);
  RenderTs.ensureInProofManifest(tree, machinePath);
  tree.write(machinePath, updated);
  return machinePath;
}

/** Interactively adds a step to a verified factory workflow and regenerates its Dafny proofs. */
export function workflowStepGenerator(tree: Tree, options: WorkflowStepOptions) {
  const machinePath = addWorkflowStep(tree, options);
  return RenderTs.afterWorkflowWrite(tree, machinePath);
}
