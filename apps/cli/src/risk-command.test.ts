import { expect, test } from 'bun:test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import * as Format from '@/format';
import * as Git from '@/git';
import * as GitRepo from '@/testing/git-repo';

/**
 * The tests that start the CLI in several processes. On a loaded 4-core
 * runner, such as a GitHub-hosted one during a full validate, one passes bun's
 * 5 s default.
 */
const spawnBudget = 30_000;

const main = path.join(import.meta.dir, 'main.ts');

async function clutchRisk(root: string, ...args: string[]) {
  const proc = Bun.spawn([process.execPath, main, 'risk', ...args], {
    cwd: root,
    stdout: 'pipe',
    stderr: 'pipe',
  });
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  return { stdout, stderr, code };
}

const read = (file: string) => readFile(path.join(Format.cliRoot, file), 'utf-8');

/** A repo with Clutch's own risk rules and guardrail list, and a `change` branch that adds `files`. */
async function changeOf(files: string[] | globalThis.Record<string, string>) {
  const repo = await GitRepo.gitRepo({
    '.clutch/risk.yaml': await read('.clutch/risk.yaml'),
    'tools/guardrail-files.json': await read('tools/guardrail-files.json'),
  });
  await Git.gitOrThrow(repo.root, 'switch', '--quiet', '--create', 'change');
  await repo.write(
    globalThis.Array.isArray(files)
      ? Object.fromEntries(files.map((file) => [file, 'changed\n']))
      : files,
  );
  await GitRepo.commitAll(repo.root, 'Change');
  return repo;
}

/** One run of `clutch risk` over a change: the tier of the change, and the tier of each file by its path. */
async function riskOf(files: string[] | globalThis.Record<string, string>) {
  await using repo = await changeOf(files);
  const result = await clutchRisk(repo.root, '--base', 'main', '--json');
  expect(result.code).toBe(0);
  const report: { tier: string; files: { path: string; tier: string }[] } = JSON.parse(
    result.stdout,
  );
  return {
    tier: report.tier,
    files: Object.fromEntries(report.files.map((file) => [file.path, file.tier])),
  };
}

/** Each path with one tier, as `riskOf` lists the files of a change. */
const eachAt = (paths: ReadonlyArray<string>, tier: string) =>
  Object.fromEntries(paths.map((file) => [file, tier]));

test(
  'a docs-only change is low',
  async () => {
    const risk = await riskOf([
      'docs/contributing/review-notes.md',
      '.changeset/quiet-fox.md',
      'apps/cli/README.md',
    ]);
    expect(risk.tier).toBe('low');
  },
  spawnBudget,
);

test(
  'tests alone are low, and app code is medium',
  async () => {
    const tests = await riskOf(['apps/cli/src/risk/tiers.test.ts']);
    expect(tests.tier).toBe('low');
    const code = await riskOf(['apps/cli/src/worktree/new.ts', 'docs/a.md']);
    expect(code.tier).toBe('medium');
  },
  spawnBudget,
);

// One run gives the tier of each path on its own, so a path that changes tier shows by name.
test(
  'what cannot be paid back is a one-way door, and the merge gate and policy docs are not',
  async () => {
    const hardCore = {
      '.gitleaks.toml': 'changed\n',
      '.gitleaksignore': 'changed\n',
      '.mcp.json': 'changed\n',
      '.cursor/mcp.json': 'changed\n',
      'packages/identity/service/actors.ts': 'changed\n',
      'packages/access/service/access.ts': 'changed\n',
      'apps/api/src/auth/session.ts': 'changed\n',
      'packages/access/repo/migrations/20261030000000_x/migration.sql': 'DROP TABLE "a";\n',
    };
    const medium = [
      '.github/rulesets/main.json',
      '.github/CODEOWNERS',
      'tools/codeowners.ts',
      'tools/github/auto-merge.ts',
      'tools/github/auto-merge-rules.ts',
      'tools/github/bot-rule.ts',
      'tools/github/weaker-journeys.ts',
      '.github/workflows/ci.yml',
      '.github/workflows/sast.yml',
      'apps/cli/src/risk/tiers.ts',
      'apps/cli/src/risk-command.ts',
    ];
    const harmless = 'packages/notes/repo/migrations/20261030000000_y/migration.sql';
    const low = [
      'docs/contributing/project-intent.md',
      'docs/contributing/review.md',
      'docs/contributing/decisions/0001-a.md',
      'docs/principles/fail-loudly.md',
      '.clutch/PLAN.md',
    ];
    const risk = await riskOf({
      ...hardCore,
      ...Object.fromEntries([...medium, ...low].map((file) => [file, 'changed\n'])),
      [harmless]: 'ALTER TABLE "a" ADD COLUMN "b" text;\n',
    });
    expect(risk.files).toEqual({
      ...eachAt(Object.keys(hardCore), 'one-way-door'),
      ...eachAt([...medium, harmless], 'medium'),
      ...eachAt(low, 'low'),
    });
    expect(risk.tier).toBe('one-way-door');
  },
  spawnBudget,
);

test(
  'skills, check scripts, lint config, workflows and any unlisted path are medium or low',
  async () => {
    const medium = [
      '.github/workflows/ci.yml',
      'tools/check-workflows.ts',
      'tools/github/pr.ts',
      'oxlint.config.ts',
      'package.json',
      'apps/web/src/app.tsx',
      'packages/sync/service/push.ts',
      'bun.lock',
      'vite.config.ts',
    ];
    const low = ['docs/a.md', 'AGENTS.md', '.agents/skills/deliver/SKILL.md'];
    const risk = await riskOf([...medium, ...low]);
    expect(risk.files).toEqual({ ...eachAt(medium, 'medium'), ...eachAt(low, 'low') });
    expect(risk.tier).toBe('medium');
  },
  spawnBudget,
);

test(
  "a workflow line that gives a grant, and the owner's login, are a one-way door",
  async () => {
    const held = {
      '.github/workflows/write-all.yml': 'permissions: write-all\n',
      '.github/workflows/contents.yml': '      contents: write\n',
      '.github/workflows/environment.yml': '    environment: release\n',
      '.github/workflows/secret.yml': '        token: secrets.T\n',
      '.github/workflows/workflow-run.yml': '  workflow_run:\n',
      'clutch.yaml': 'automerge:\n  owner: someone\n',
    };
    const readOnly = {
      '.github/workflows/ci.yml': 'jobs:\n  a:\n    runs-on: x\n',
      '.github/workflows/read.yml': 'permissions:\n  contents: read\n',
    };
    const risk = await riskOf({ ...held, ...readOnly });
    expect(risk.files).toEqual({
      ...eachAt(Object.keys(held), 'one-way-door'),
      ...eachAt(Object.keys(readOnly), 'medium'),
    });
  },
  spawnBudget,
);

test('the text output names the files at the change tier and the pattern that set it', async () => {
  await using repo = await changeOf(['apps/web/src/app.ts', 'docs/a.md']);
  const result = await clutchRisk(repo.root, '--base', 'main');
  expect(result).toMatchObject({
    code: 0,
    stdout: 'risk/medium\n  apps/web/src/app.ts  (unmatched)\n',
  });
});

test('a missing risk file is an error that says so', async () => {
  await using repo = await GitRepo.gitRepo({ 'docs/a.md': 'a\n' });
  const result = await clutchRisk(repo.root, '--base', 'main', '--json');
  expect(result.code).toBe(1);
  expect(JSON.parse(result.stdout)).toMatchObject({
    status: 'error',
    message: '.clutch/risk.yaml is missing. Copy it from the Clutch template.',
  });
});
