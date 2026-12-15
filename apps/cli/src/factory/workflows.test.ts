import { afterEach, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as Check from '@/factory/check';

const scratchDirs: string[] = [];

function makeProject() {
  const project = mkdtempSync(path.join(tmpdir(), 'clutch-factory-wf-'));
  scratchDirs.push(project);
  mkdirSync(path.join(project, 'factory/agents/review'), { recursive: true });
  mkdirSync(path.join(project, 'factory/runners'), { recursive: true });
  mkdirSync(path.join(project, 'factory/workflows'), { recursive: true });
  writeFileSync(
    path.join(project, 'factory/models.yaml'),
    'models:\n  - id: claude-opus-5-5\n    harness: claude\n',
  );
  writeFileSync(
    path.join(project, 'factory/runners/spark.yaml'),
    'description: Local runner\nmachine: spark\nt3_environment: local\nworkspace: worktree\n',
  );
  writeFileSync(
    path.join(project, 'factory/agents/review/agent.md'),
    '---\nrole: review\ndescription: Review agent\nharness: claude\nmodel: claude-opus-5-5\nrunner: spark\n---\n\nReview the diff.\n',
  );
  return project;
}

afterEach(() => {
  for (const dir of scratchDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('checkFactoryTree workflows validation', () => {
  test('passes when workflow machine, proofs, manifest entry and agent references are valid', async () => {
    const project = makeProject();
    writeFileSync(
      path.join(project, 'factory/workflows/review.machine.ts'),
      `export function workflowSpec() {
        return { name: 'review', execution: 'parallel', maxRounds: 2, steps: [
          { id: 'council', dependsOn: [], required: true },
          { id: 'verify', dependsOn: [], required: true },
        ] };
      }
      export const workflowBindings = {
        description: 'Review gate',
        steps: { council: { agent: 'review', skill: 'audit' }, verify: { agent: 'review' } },
      };`,
    );
    mkdirSync(path.join(project, '.agents/skills/audit'), { recursive: true });
    writeFileSync(path.join(project, '.agents/skills/audit/SKILL.md'), '# Audit');
    writeFileSync(path.join(project, 'factory/workflows/review.machine.dfy'), '// proof\n');
    writeFileSync(path.join(project, 'factory/workflows/review.machine.dfy.gen'), '// gen\n');
    writeFileSync(
      path.join(project, 'LemmaScript-files.txt'),
      'factory/workflows/review.machine.ts\n',
    );

    const result = await Check.checkFactoryTree(path.join(project, 'factory'), project);
    expect(result.problems).toEqual([]);
    expect(result.counts.workflows).toBe(1);
  });

  test('reports missing proof files, missing LemmaScript manifest entry and unknown agents', async () => {
    const project = makeProject();
    writeFileSync(
      path.join(project, 'factory/workflows/bad.machine.ts'),
      `export function workflowSpec() {
        return { name: 'bad', execution: 'parallel', maxRounds: 1,
          steps: [{ id: 'check', dependsOn: [], required: true }] };
      }
      export const workflowBindings = {
        description: 'Missing proofs and agent',
        onFailAgent: 'missing-rework',
        steps: { check: { agent: 'ghost', skill: 'missing-skill' } },
      };`,
    );
    writeFileSync(
      path.join(project, 'LemmaScript-files.txt'),
      'apps/cli/src/workflow/kernel.machine.ts\n',
    );

    const result = await Check.checkFactoryTree(path.join(project, 'factory'), project);
    expect(result.problems.some((p) => p.reason.includes('bad.machine.dfy'))).toBe(true);
    expect(
      result.problems.some((p) => p.reason.includes('not listed in LemmaScript-files.txt')),
    ).toBe(true);
    expect(result.problems.some((p) => p.reason.includes('No folder agents/ghost/'))).toBe(true);
    expect(result.problems.some((p) => p.reason.includes('No folder agents/missing-rework/'))).toBe(
      true,
    );
    expect(
      result.problems.some((p) => p.reason.includes('.agents/skills/missing-skill/SKILL.md')),
    ).toBe(true);
  });
});
