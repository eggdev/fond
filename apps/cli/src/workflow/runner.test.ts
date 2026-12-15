import { afterEach, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { Deferred, Effect } from 'effect';

import { workflowCommand } from '@/workflow-command';
import * as Handlers from '@/workflow/handlers';
import * as Runner from '@/workflow/runner';
import type { StepHandlerMap } from '@/workflow/runner';
import type { WorkflowDefinition } from '@/workflow/schema';

const scratchDirs: string[] = [];

function makeScratch() {
  const dir = mkdtempSync(path.join(tmpdir(), 'clutch-workflow-'));
  scratchDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of scratchDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('Effect workflow runner', () => {
  test('executes eligible steps concurrently in parallel mode', async () => {
    const definition: WorkflowDefinition<'alpha' | 'beta'> = {
      name: 'review',
      description: 'Parallel gate',
      execution: 'parallel',
      maxRounds: 2,
      steps: [
        { id: 'beta', dependsOn: [], required: true },
        { id: 'alpha', dependsOn: [], required: true },
      ],
    };

    const result = await Effect.runPromise(
      Effect.gen(function* () {
        const alphaStarted = yield* Deferred.make<boolean>();
        const betaStarted = yield* Deferred.make<boolean>();
        const handlers: StepHandlerMap<'alpha' | 'beta'> = {
          alpha: () =>
            Effect.gen(function* () {
              yield* Deferred.succeed(alphaStarted, true);
              yield* Deferred.await(betaStarted);
              return { outcome: 'pass', note: 'alpha ok' };
            }),
          beta: () =>
            Effect.gen(function* () {
              yield* Deferred.succeed(betaStarted, true);
              yield* Deferred.await(alphaStarted);
              return { outcome: 'pass', note: 'beta ok' };
            }),
        };
        return yield* Runner.runWorkflow({ definition, handlers, root: process.cwd() });
      }),
    );

    expect(result.status).toBe('passed');
    expect(result.execution).toBe('parallel');
    expect(result.trace.map((entry) => entry.stepId)).toEqual(['alpha', 'beta']);
  });

  test('executes eligible steps in alphabetical order when sequential mode is enabled', async () => {
    const definition: WorkflowDefinition<'council' | 'security' | 'verify'> = {
      name: 'review',
      description: 'Alphabetical fallback',
      execution: 'parallel',
      maxRounds: 1,
      steps: [
        { id: 'verify', dependsOn: [], required: true },
        { id: 'security', dependsOn: [], required: true },
        { id: 'council', dependsOn: [], required: true },
      ],
    };
    const order: string[] = [];
    const handlers: StepHandlerMap<'council' | 'security' | 'verify'> = {
      council: () =>
        Effect.sync(() => {
          order.push('council');
          return { outcome: 'pass' };
        }),
      security: () =>
        Effect.sync(() => {
          order.push('security');
          return { outcome: 'pass' };
        }),
      verify: () =>
        Effect.sync(() => {
          order.push('verify');
          return { outcome: 'pass' };
        }),
    };

    const result = await Effect.runPromise(
      Runner.runWorkflow({ definition, handlers, execution: 'sequential', root: process.cwd() }),
    );
    expect(result.status).toBe('passed');
    expect(result.execution).toBe('sequential');
    expect(order).toEqual(['council', 'security', 'verify']);
  });

  test('retries across rounds on failure and passes after rework', async () => {
    const definition: WorkflowDefinition<'general' | 'simplify'> = {
      name: 'implement',
      description: 'Pipeline with rework',
      execution: 'parallel',
      maxRounds: 2,
      steps: [
        { id: 'general', dependsOn: [], required: true },
        { id: 'simplify', dependsOn: ['general'], required: true },
      ],
    };
    let simplifyAttempts = 0;
    const handlers: StepHandlerMap<'general' | 'simplify'> = {
      general: () => Effect.succeed({ outcome: 'pass' }),
      simplify: () =>
        Effect.sync(() => {
          simplifyAttempts += 1;
          return { outcome: simplifyAttempts === 1 ? 'fail' : 'pass' };
        }),
    };

    const result = await Effect.runPromise(
      Runner.runWorkflow({ definition, handlers, root: process.cwd() }),
    );
    expect(result.status).toBe('passed');
    expect(result.round).toBe(2);
    expect(result.revision).toBe(2);
    expect(result.trace.map((e) => `${e.round}:${e.stepId}:${e.outcome}`)).toEqual([
      '1:general:pass',
      '1:simplify:fail',
      '2:general:pass',
      '2:simplify:pass',
    ]);
  });

  test('halts immediately on cancel and reports WorkflowRunError when unbound', async () => {
    const definition: WorkflowDefinition<'a' | 'b'> = {
      name: 'plan',
      description: 'Cancel test',
      execution: 'sequential',
      maxRounds: 2,
      steps: [
        { id: 'a', dependsOn: [], required: true },
        { id: 'b', dependsOn: ['a'], required: true },
      ],
    };
    const called: string[] = [];
    const cancelled = await Effect.runPromise(
      Runner.runWorkflow({
        definition,
        handlers: {
          a: () =>
            Effect.sync(() => {
              called.push('a');
              return { outcome: 'cancel', note: 'owner cancelled' };
            }),
          b: () =>
            Effect.sync(() => {
              called.push('b');
              return { outcome: 'pass' };
            }),
        },
        root: process.cwd(),
      }),
    );
    expect(cancelled.status).toBe('cancelled');
    expect(called).toEqual(['a']);

    const missing = await Effect.runPromise(
      Effect.flip(
        Runner.runWorkflow({
          definition,
          handlers: {} as StepHandlerMap<'a' | 'b'>,
          root: process.cwd(),
        }),
      ),
    );
    expect(missing).toBeInstanceOf(Runner.WorkflowRunError);
    expect(missing.kind).toBe('missing-handler');
  });

  test('parses explicit WORKFLOW_OUTCOME markers and falls back to exit code', () => {
    expect(
      Handlers.parseStepOutcome('logs\nWORKFLOW_OUTCOME: cancel aborted by user\n', 0),
    ).toEqual({
      outcome: 'cancel',
      note: 'aborted by user',
    });
    expect(Handlers.parseStepOutcome('ok', 0)).toEqual({ outcome: 'pass' });
    expect(Handlers.parseStepOutcome('boom', 1)).toEqual({ outcome: 'fail' });
  });
});

describe('clutch workflow CLI command', () => {
  test('lists and runs workflows end to end with test handlers and --dry-run', async () => {
    const root = makeScratch();
    mkdirSync(path.join(root, 'factory/workflows'), { recursive: true });
    writeFileSync(
      path.join(root, 'factory/workflows/sample.machine.ts'),
      `export function workflowSpec() {
        return { name: 'sample', execution: 'parallel', maxRounds: 2,
          steps: [
            { id: 'zeta', dependsOn: [], required: true },
            { id: 'alpha', dependsOn: [], required: true },
          ] };
      }
      export const workflowBindings = {
        description: 'Sample factory workflow',
        steps: { zeta: { command: ['true'] }, alpha: { command: ['true'] } },
      };`,
    );

    const logs: string[] = [];
    const origLog = console.log;
    console.log = (...args: unknown[]) => {
      logs.push(args.map(String).join(' '));
    };
    try {
      const listCode = await workflowCommand(
        ['list', '--root', path.join(root, 'factory'), '--json'],
        root,
      );
      expect(listCode).toBe(0);
      const listJson = JSON.parse(logs.at(-1) ?? '{}') as {
        workflows: { name: string; valid: boolean }[];
      };
      expect(listJson.workflows[0]?.name).toBe('sample');
      expect(listJson.workflows[0]?.valid).toBe(true);

      const runCode = await workflowCommand(
        [
          'run',
          'sample',
          '--issue',
          'CL-1002',
          '--execution',
          'sequential',
          '--dry-run',
          '--root',
          path.join(root, 'factory'),
          '--json',
        ],
        root,
      );
      expect(runCode).toBe(0);
      const runJson = JSON.parse(logs.at(-1) ?? '{}') as {
        status: string;
        execution: string;
        trace: { stepId: string; outcome: string }[];
      };
      expect(runJson.status).toBe('passed');
      expect(runJson.execution).toBe('sequential');
      expect(runJson.trace.map((t) => t.stepId)).toEqual(['alpha', 'zeta']);

      const failCode = await workflowCommand(
        ['run', 'sample', '--root', path.join(root, 'factory'), '--json'],
        root,
        {
          handlers: {
            alpha: () => Effect.succeed({ outcome: 'cancel', note: 'stopped' }),
            zeta: () => Effect.succeed({ outcome: 'pass' }),
          },
        },
      );
      expect(failCode).toBe(1);
      const failJson = JSON.parse(logs.at(-1) ?? '{}') as { status: string };
      expect(failJson.status).toBe('cancelled');
    } finally {
      console.log = origLog;
    }
  });
});
