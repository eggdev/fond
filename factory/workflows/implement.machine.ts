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
  //@ ensures \result.name === "implement"
  //@ ensures \result.execution === "parallel"
  //@ ensures \result.maxRounds === 2 && \result.maxRounds >= 1
  //@ ensures \result.steps.length === 3
  //@ ensures \result.steps[0].id === "general" && \result.steps[0].required === true
  //@ ensures \result.steps[0].dependsOn.length === 0
  //@ ensures \result.steps[1].id === "simplify" && \result.steps[1].required === true
  //@ ensures \result.steps[1].dependsOn.length === 1
  //@ ensures \result.steps[1].dependsOn[0] === "general"
  //@ ensures \result.steps[2].id === "prep-for-prod" && \result.steps[2].required === true
  //@ ensures \result.steps[2].dependsOn.length === 1
  //@ ensures \result.steps[2].dependsOn[0] === "simplify"
  return {
    name: 'implement',
    execution: 'parallel',
    maxRounds: 2,
    steps: [
      {
        id: 'general',
        dependsOn: [],
        required: true,
      },
      {
        id: 'simplify',
        dependsOn: ['general'],
        required: true,
      },
      {
        id: 'prep-for-prod',
        dependsOn: ['simplify'],
        required: true,
      },
    ],
  };
}

//@ skip
export const workflowBindings = {
  description: 'Implement the issue, simplify the changes, then verify readiness for review.',
  steps: {
    general: {
      agent: 'implement',
      skill: 'deliver',
      prompt: 'Implement the issue end to end following its plan, acceptance criteria and tests.',
    },
    simplify: {
      agent: 'implement',
      prompt:
        'Review your implementation and simplify it for clarity, minimalism and efficiency without dropping behavior or tests.',
    },
    'prep-for-prod': {
      agent: 'implement',
      skill: 'deliver',
      prompt:
        'Use the deliver skill to verify the acceptance criteria and run validate before handing off to review.',
    },
  },
} as const;
