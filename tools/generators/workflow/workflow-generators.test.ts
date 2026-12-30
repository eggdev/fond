import { afterEach, describe, expect, test } from 'bun:test';
import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import * as GeneratorTs from '@tools/generators/workflow-step/generator.ts';
import * as WorkflowGeneratorTs from '@tools/generators/workflow/generator.ts';
import * as RenderTs from '@tools/generators/workflow/render.ts';

const miseDafny = [
  'mise',
  'exec',
  'dotnet@8.0.415',
  'dotnet:Dafny@4.11.0',
  'github:Z3Prover/z3@4.14.1',
  '--',
];
function hasDafny(prefix: string[]) {
  const executable = prefix[0] ?? 'dafny';
  return (
    Bun.which(executable) !== null &&
    Bun.spawnSync([...prefix, 'dafny', '--version'], { stdout: 'ignore', stderr: 'ignore' })
      .exitCode === 0
  );
}
function findDafny() {
  if (hasDafny([])) {
    return [];
  }
  return hasDafny(miseDafny) ? miseDafny : undefined;
}
const dafnyPrefix = findDafny();

const scratchDirs: string[] = [];

function makeScratch() {
  const dir = mkdtempSync(path.join(tmpdir(), 'clutch-wf-gen-'));
  scratchDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of scratchDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('workflow and workflow-step generators', () => {
  test('addWorkflow scaffolds a verified machine and registers it in LemmaScript-files.txt', () => {
    const tree = createTreeWithEmptyWorkspace();
    tree.write('factory/agents/review/agent.md', '---\nrole: review\n---\nReview.\n');
    tree.write(
      'LemmaScript-files.txt',
      '# Kernel proofs\napps/cli/src/workflow/kernel.machine.ts\n',
    );

    const file = WorkflowGeneratorTs.addWorkflow(tree, {
      name: 'release-gate',
      description: 'Verifies release readiness.',
      execution: 'parallel',
      maxRounds: 2,
      step: 'checks',
      agent: 'review',
    });

    expect(file).toBe('factory/workflows/release-gate.machine.ts');
    const source = tree.read(file, 'utf-8') ?? '';
    const parsed = RenderTs.parseWorkflowConfigSource(source, file);
    expect(parsed.name).toBe('release-gate');
    expect(parsed.steps.map((s) => s.id)).toEqual(['checks']);
    expect(source).toContain('//@ verify');
    expect(tree.read('LemmaScript-files.txt', 'utf-8')).toBe(
      `# Kernel proofs\napps/cli/src/workflow/kernel.machine.ts\n${file}\n`,
    );

    // Duplicate workflow name fails loudly.
    expect(() => WorkflowGeneratorTs.addWorkflow(tree, { name: 'release-gate' })).toThrow(
      'already exists',
    );
  });

  test('addWorkflowStep updates the single canonical machine and LemmaScript postconditions', () => {
    const tree = createTreeWithEmptyWorkspace();
    tree.write('factory/agents/review/agent.md', '---\nrole: review\n---\nReview.\n');
    tree.write('factory/agents/verify/agent.md', '---\nrole: verify\n---\nVerify.\n');

    WorkflowGeneratorTs.addWorkflow(tree, {
      name: 'ship-check',
      step: 'council',
      agent: 'review',
    });
    const original = 'factory/workflows/ship-check.machine.ts';
    const helper = 'export const customHelper = () => true;';
    tree.write(original, `${tree.read(original, 'utf-8')}\n${helper}\n`);
    const file = GeneratorTs.addWorkflowStep(tree, {
      workflow: 'ship-check',
      step: 'security-audit',
      dependsOn: 'council,council',
      required: true,
      agent: 'verify',
      skill: 'audit-codebase',
      prompt: 'Audit diff for security risks.',
    });

    const source = tree.read(file, 'utf-8') ?? '';
    const parsed = RenderTs.parseWorkflowConfigSource(source, file);
    expect(parsed.steps.map((s) => s.id)).toEqual(['council', 'security-audit']);
    expect(parsed.steps[1]?.dependsOn).toEqual(['council']);
    expect(source).toContain('export function workflowSpec(): WorkflowGraphSpec');
    expect(source).toContain('\\result.steps[1].required === true');
    expect(source).toContain(helper);

    // Duplicate step and unknown prerequisite fail loudly.
    expect(() =>
      GeneratorTs.addWorkflowStep(tree, { workflow: 'ship-check', step: 'council' }),
    ).toThrow('already declares step');
    expect(() =>
      GeneratorTs.addWorkflowStep(tree, {
        workflow: 'ship-check',
        step: 'extra',
        dependsOn: 'missing',
      }),
    ).toThrow('does not exist');
  });

  test('uses factory.root and rejects missing handlers and duplicate manifest entries', () => {
    const tree = createTreeWithEmptyWorkspace();
    tree.write('clutch.yaml', 'factory:\n  root: custom/factory\n');
    expect(() => WorkflowGeneratorTs.addWorkflow(tree, { name: 'gate' })).toThrow(
      'requires an agent or a command',
    );
    const stale = 'custom/factory/workflows/stale.machine.ts';
    tree.write('LemmaScript-files.txt', `# Existing entries\n${stale}\n`);
    expect(() =>
      WorkflowGeneratorTs.addWorkflow(tree, { name: 'stale', command: ['true'] }),
    ).toThrow('duplicate entry');
    expect(tree.exists(stale)).toBe(false);
    const file = WorkflowGeneratorTs.addWorkflow(tree, { name: 'gate', command: ['true'] });
    expect(file).toBe('custom/factory/workflows/gate.machine.ts');
    expect(
      GeneratorTs.addWorkflowStep(tree, {
        workflow: 'gate',
        step: 'final',
        command: ['bun', 'test'],
      }),
    ).toBe(file);
    const parsed = RenderTs.parseWorkflowConfigSource(tree.read(file, 'utf-8') ?? '', file);
    expect(parsed.steps[1]?.command).toEqual(['bun', 'test']);
    expect(() =>
      GeneratorTs.addWorkflowStep(tree, {
        workflow: 'gate',
        step: 'extra',
        prompt: 'Only a prompt',
      }),
    ).toThrow('requires an agent or a command');
  });

  test('generated and step-extended workflow verifies cleanly with LemmaScript and Dafny', () => {
    const tree = createTreeWithEmptyWorkspace();
    WorkflowGeneratorTs.addWorkflow(tree, {
      name: 'smoke-gate',
      step: 'build',
      maxRounds: 2,
      command: ['true'],
    });
    const rel = 'factory/workflows/smoke-gate.machine.ts';
    const initial = tree.read(rel, 'utf-8') ?? '';
    GeneratorTs.addWorkflowStep(tree, {
      workflow: 'smoke-gate',
      step: 'verify-smoke',
      dependsOn: 'build',
      required: true,
      command: ['true'],
    });
    const source = tree.read(rel, 'utf-8') ?? '';

    const scratch = makeScratch();
    mkdirSync(path.join(scratch, 'factory/workflows'), { recursive: true });
    writeFileSync(
      path.join(scratch, 'lemmascript.json'),
      JSON.stringify({
        'string-semantics': 'javascript-utf16',
        'dafny-library': 'local',
        'run-log': false,
      }),
    );
    const machineFile = path.join(scratch, rel);
    writeFileSync(machineFile, initial);

    const lscBin = path.resolve(import.meta.dir, '../../../node_modules/.bin/lsc');
    const gen = Bun.spawnSync(
      [...(dafnyPrefix ?? []), lscBin, 'gen', '--backend=dafny', machineFile],
      {
        cwd: scratch,
        stdout: 'pipe',
        stderr: 'pipe',
      },
    );
    expect(gen.exitCode).toBe(0);
    const proofFile = machineFile.replace(/\.ts$/u, '.dfy');
    const handEdit = '// This manual proof note survives workflow-step.';
    appendFileSync(proofFile, `\n${handEdit}\n`);
    expect(readFileSync(proofFile, 'utf-8')).toContain(handEdit);
    if (!dafnyPrefix) {
      return;
    }

    writeFileSync(machineFile, source);
    symlinkSync(path.dirname(path.dirname(lscBin)), path.join(scratch, 'node_modules'), 'dir');
    const driver = path.join(scratch, 'refresh.ts');
    const renderer = path.join(import.meta.dir, 'render.ts');
    writeFileSync(
      driver,
      [
        `import { afterWorkflowWrite } from ${JSON.stringify(renderer)};`,
        `afterWorkflowWrite({ root: process.cwd() }, ${JSON.stringify(rel)})();`,
      ].join('\n'),
    );
    const regen = Bun.spawnSync([...dafnyPrefix, process.execPath, driver], {
      cwd: scratch,
      stdout: 'pipe',
      stderr: 'pipe',
    });
    const output = `${regen.stdout.toString()}${regen.stderr.toString()}`;
    expect(output).toContain('0 errors');
    expect(regen.exitCode).toBe(0);
    const proof = readFileSync(proofFile, 'utf-8');
    expect(proof).toContain(handEdit);
    expect(proof).toContain('"verify-smoke"');
  }, 30_000);
});
