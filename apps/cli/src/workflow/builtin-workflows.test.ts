import { expect, test } from 'bun:test';
import path from 'node:path';

import { Effect } from 'effect';

import * as Discover from '@/workflow/discover';
import * as Runner from '@/workflow/runner';

const factory = path.resolve(import.meta.dir, '../../../../factory');
const pass = () => Effect.succeed({ outcome: 'pass' as const });

for (const execution of ['parallel', 'sequential'] as const) {
  test(`plan executes the prototype gate before finalizing in ${execution} mode`, async () => {
    const definition = await Discover.loadWorkflowByName(factory, 'plan');
    const result = await Effect.runPromise(
      Runner.runWorkflow({
        definition,
        execution,
        root: factory,
        handlers: { scope: pass, prototype: pass, 'finalize-spec': pass },
      }),
    );
    expect(result.status).toBe('passed');
    expect(result.trace.map((entry) => entry.stepId)).toEqual([
      'scope',
      'prototype',
      'finalize-spec',
    ]);
  });
}

test('implement runs all stages in order and uses the committed deliver skill', async () => {
  const definition = await Discover.loadWorkflowByName(factory, 'implement');
  const result = await Effect.runPromise(
    Runner.runWorkflow({
      definition,
      root: factory,
      handlers: { general: pass, simplify: pass, 'prep-for-prod': pass },
    }),
  );
  expect(result.status).toBe('passed');
  expect(result.trace.map((entry) => entry.stepId)).toEqual([
    'general',
    'simplify',
    'prep-for-prod',
  ]);
  expect(definition.steps.find((step) => step.id === 'prep-for-prod')?.skill).toBe('deliver');
});

test('review binds rework to implementation and requires all three gates', async () => {
  const definition = await Discover.loadWorkflowByName(factory, 'review');
  expect(definition.onFailAgent).toBe('implement');
  expect(
    definition.steps.map(({ id, required, dependsOn }) => ({ id, required, dependsOn })),
  ).toEqual([
    { id: 'council', required: true, dependsOn: [] },
    { id: 'security', required: true, dependsOn: [] },
    { id: 'verify', required: true, dependsOn: [] },
  ]);
});
