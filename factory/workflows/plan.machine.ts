type WorkflowStepSpec = {
  readonly id: string;
  readonly dependsOn: ReadonlyArray<string>;
  readonly required: boolean;
};

type WorkflowGraphSpec = {
  readonly name: string;
  readonly execution: 'parallel' | 'sequential';
  readonly maxRounds: number;
  readonly steps: ReadonlyArray<WorkflowStepSpec>;
};

export function workflowSpec(): WorkflowGraphSpec {
  //@ verify
  //@ pure
  //@ ensures \result.name === "plan"
  //@ ensures \result.execution === "parallel"
  //@ ensures \result.maxRounds === 2 && \result.maxRounds >= 1
  //@ ensures \result.steps.length === 3
  //@ ensures \result.steps[0].id === "scope" && \result.steps[0].required === true
  //@ ensures \result.steps[0].dependsOn.length === 0
  //@ ensures \result.steps[1].id === "prototype" && \result.steps[1].required === true
  //@ ensures \result.steps[1].dependsOn.length === 1
  //@ ensures \result.steps[1].dependsOn[0] === "scope"
  //@ ensures \result.steps[2].id === "finalize-spec" && \result.steps[2].required === true
  //@ ensures \result.steps[2].dependsOn.length === 2
  //@ ensures \result.steps[2].dependsOn[0] === "scope"
  //@ ensures \result.steps[2].dependsOn[1] === "prototype"
  return {
    name: 'plan',
    execution: 'parallel',
    maxRounds: 2,
    steps: [
      {
        id: 'scope',
        dependsOn: [],
        required: true,
      },
      {
        id: 'prototype',
        dependsOn: ['scope'],
        required: true,
      },
      {
        id: 'finalize-spec',
        dependsOn: ['scope', 'prototype'],
        required: true,
      },
    ],
  };
}

//@ skip
export const workflowBindings = {
  description:
    'Scope an issue, optionally prototype ambiguous product or UI work, and finalize the spec.',
  steps: {
    scope: {
      agent: 'spec',
      prompt: 'Extract the outcome, constraints, affected files and open product decisions.',
    },
    prototype: {
      agent: 'spec',
      prompt:
        'When product direction or UI behavior is ambiguous, build or evaluate a quick prototype; otherwise return WORKFLOW_OUTCOME: pass.',
    },
    'finalize-spec': {
      agent: 'spec',
      prompt: 'Write Steps, Files, Acceptance criteria and Verify into the issue record.',
    },
  },
} as const;
