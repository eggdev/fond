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
  //@ ensures \result.name === "review"
  //@ ensures \result.execution === "parallel"
  //@ ensures \result.maxRounds === 3 && \result.maxRounds >= 1
  //@ ensures \result.steps.length === 3
  //@ ensures \result.steps[0].id === "council" && \result.steps[0].required === true
  //@ ensures \result.steps[0].dependsOn.length === 0
  //@ ensures \result.steps[1].id === "security" && \result.steps[1].required === true
  //@ ensures \result.steps[1].dependsOn.length === 0
  //@ ensures \result.steps[2].id === "verify" && \result.steps[2].required === true
  //@ ensures \result.steps[2].dependsOn.length === 0
  return {
    name: 'review',
    execution: 'parallel',
    maxRounds: 3,
    steps: [
      {
        id: 'council',
        dependsOn: [],
        required: true,
      },
      {
        id: 'security',
        dependsOn: [],
        required: true,
      },
      {
        id: 'verify',
        dependsOn: [],
        required: true,
      },
    ],
  };
}

//@ skip
export const workflowBindings = {
  description:
    'Run council review, security review and runtime verification; all three must pass on the same revision.',
  onFailAgent: 'implement',
  steps: {
    council: {
      agent: 'review',
      prompt:
        'Run multi-angle council review of the PR diff against architecture, review rules and acceptance criteria.',
    },
    security: {
      agent: 'review',
      skill: 'audit-codebase',
      prompt:
        'Audit the PR diff for security, authorization, injection, secret handling and tenant-isolation risks.',
    },
    verify: {
      agent: 'verify',
      skill: 'verify',
      prompt:
        'Exercise the changed behavior end to end and verify proof receipts match the PR head.',
    },
  },
} as const;
