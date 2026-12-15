import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as Catalog from '@repo/journeys/types/catalog';
import { parse } from 'yaml';

import * as Tiers from '@/risk/tiers';
import type { RiskConfig } from '@/risk/tiers';
import { defined } from '@/testing/defined';

const config: RiskConfig = {
  unmatched: 'high',
  rules: [
    { tier: 'low', paths: ['docs/**', '**/*.md'], except: [] },
    { tier: 'medium', paths: ['apps/**'], except: ['**/*.md'] },
    { tier: 'one-way-door', paths: ['.github/workflows/**', 'AGENTS.md'], except: [] },
  ],
};

const tierOf = (file: string) => Tiers.classify(config, [file])[0];

test('the highest matching tier wins, whatever the rule order', () => {
  expect(tierOf('AGENTS.md')).toEqual({
    path: 'AGENTS.md',
    tier: 'one-way-door',
    pattern: 'AGENTS.md',
  });
  expect(tierOf('apps/web/src/app.ts')).toMatchObject({ tier: 'medium', pattern: 'apps/**' });
  expect(tierOf('docs/guide.md')).toMatchObject({ tier: 'low' });
});

test('except keeps a file out of its rule, so a lower rule decides', () => {
  expect(tierOf('apps/web/README.md')).toMatchObject({ tier: 'low', pattern: '**/*.md' });
});

test('a file that no rule matches gets the unmatched tier and no pattern', () => {
  expect(tierOf('vite.config.ts')).toEqual({ path: 'vite.config.ts', tier: 'high' });
});

test('a change takes the highest tier of its files, and an empty change is low', () => {
  expect(Tiers.changeTier(Tiers.classify(config, ['docs/a.md', 'apps/web/src/app.ts']))).toBe(
    'medium',
  );
  expect(Tiers.changeTier(Tiers.classify(config, ['docs/a.md', '.github/workflows/ci.yml']))).toBe(
    'one-way-door',
  );
  expect(Tiers.changeTier([])).toBe('low');
});

test('the validator names the path of each bad value', () => {
  const { config: parsed, errors } = Tiers.validateRiskConfig({
    schemaVersion: 1,
    unmatched: 'severe',
    rules: [{ tier: 'low', paths: 'docs/**', colour: 'red' }],
  });
  expect(parsed).toBeUndefined();
  expect(errors).toEqual([
    { path: 'unmatched', message: 'Expected "low" | "medium" | "high" | "one-way-door"' },
    { path: 'rules.0.colour', message: 'Expected no excess property' },
    { path: 'rules.0.paths', message: 'Expected array' },
  ]);
});

test('a valid config fills in an empty except list', () => {
  const { config: parsed } = Tiers.validateRiskConfig({
    schemaVersion: 1,
    unmatched: 'medium',
    rules: [{ tier: 'one-way-door', guardrails: 'tools/guardrail-files.json' }],
  });
  expect(parsed).toEqual({
    unmatched: 'medium',
    rules: [
      { tier: 'one-way-door', paths: [], except: [], guardrails: 'tools/guardrail-files.json' },
    ],
  });
});

test.each([
  ['schema version', { schemaVersion: 2 }, 'schemaVersion'],
  ['unknown root key', { colour: 'red' }, 'colour'],
  ['empty rules', { rules: [] }, 'rules'],
  ['unknown rule key', { rules: [{ tier: 'low', colour: 'red' }] }, 'rules.0.colour'],
  ['invalid tier', { rules: [{ tier: 'severe' }] }, 'rules.0.tier'],
  ['nonstring glob', { rules: [{ tier: 'low', paths: [1] }] }, 'rules.0.paths.0'],
  ['nonstring exception', { rules: [{ tier: 'low', except: [1] }] }, 'rules.0.except.0'],
  ['empty guardrail path', { rules: [{ tier: 'low', guardrails: '' }] }, 'rules.0.guardrails'],
  ['empty lines', { rules: [{ tier: 'low', lines: [] }] }, 'rules.0.lines'],
  ['empty regex', { rules: [{ tier: 'low', lines: [''] }] }, 'rules.0.lines'],
  ['empty journeys', { rules: [{ tier: 'low', journeys: [] }] }, 'rules.0.journeys'],
  ['nonstring journey', { rules: [{ tier: 'low', journeys: [1] }] }, 'rules.0.journeys.0'],
])('the risk schema rejects %s before classification', (_name, invalid, errorPath) => {
  const result = Tiers.validateRiskConfig({
    schemaVersion: 1,
    unmatched: 'high',
    rules: [{ tier: 'low' }],
    ...invalid,
  });
  expect(result.config).toBeUndefined();
  expect(result.errors.map((error) => error.path)).toContain(errorPath);
});

test('guardrail expansion cannot mutate another rule’s default paths', () => {
  const { config: parsed } = Tiers.validateRiskConfig({
    schemaVersion: 1,
    unmatched: 'high',
    rules: [{ tier: 'low' }, { tier: 'high' }],
  });
  parsed?.rules[0]?.paths.push('docs/**');
  expect(parsed?.rules[1]?.paths).toEqual([]);
});

test('a lines rule matches a file only by a changed line, and a file with no diff matches', () => {
  const lines: RiskConfig = {
    unmatched: 'medium',
    rules: [
      {
        tier: 'one-way-door',
        paths: ['.github/workflows/**'],
        except: [],
        lines: ['^\\s*permissions:'],
      },
    ],
  };
  const changed = new Map([
    ['.github/workflows/a.yml', ['    steps:']],
    ['.github/workflows/b.yml', ['permissions:']],
  ]);
  const files = ['.github/workflows/a.yml', '.github/workflows/b.yml', '.github/workflows/c.yml'];
  expect(Tiers.classify(lines, files, changed).map((file) => file.tier)).toEqual([
    'medium',
    'one-way-door',
    'one-way-door',
  ]);
});

const linesRule = (lines: unknown) => ({
  schemaVersion: 1,
  unmatched: 'medium',
  rules: [{ tier: 'low', paths: ['a'], lines }],
});

test('lines must be a list of valid regular expressions', () => {
  expect(Tiers.validateRiskConfig(linesRule(['('])).errors).toEqual([
    { path: 'rules.0.lines', message: 'Expected a list of regular expressions.' },
  ]);
  expect(defined(Tiers.validateRiskConfig(linesRule(['^a'])).config?.rules[0]).lines).toEqual([
    '^a',
  ]);
});

test("this repository's risk file holds only a migration that can lose data", () => {
  const file = path.join(import.meta.dir, '../../../../.clutch/risk.yaml');
  const { config: real } = Tiers.validateRiskConfig(parse(readFileSync(file, 'utf-8')));
  if (!real) {
    throw new Error('.clutch/risk.yaml is not valid');
  }
  const migration = 'packages/notes/migrations/0007_x.sql';
  const tierFor = (line: string) =>
    Tiers.classify(real, [migration], new Map([[migration, [line]]]))[0]?.tier;
  for (const line of [
    'ALTER TABLE "a" ADD COLUMN "b" text;',
    'CREATE TABLE "a" ("b" text);',
    'ALTER TABLE "a" DROP CONSTRAINT "b";',
    'ALTER TABLE "a" ALTER COLUMN "b" DROP NOT NULL;',
    '  DROP CONSTRAINT "b";',
    'DROP INDEX "b";',
  ]) {
    expect(tierFor(line)).toBe('medium');
  }
  for (const line of [
    'DROP TABLE "a";',
    'drop table "a";',
    'ALTER TABLE "a" DROP COLUMN "b";',
    'ALTER TABLE "a" DROP "b";',
    'TRUNCATE "a";',
    'UPDATE "a" SET "b" = NULL;',
    'DELETE FROM "a";',
    'ALTER TABLE "a" ALTER COLUMN "b" SET DATA TYPE integer;',
    'ALTER TABLE "a" ALTER COLUMN "b" TYPE integer;',
    'ALTER TABLE "a" ALTER "b" TYPE integer;',
    '  DROP "b";',
  ]) {
    expect(tierFor(line)).toBe('one-way-door');
  }
  expect(Tiers.classify(real, ['docs/principles/x.md'])[0]?.tier).toBe('low');
  expect(Tiers.classify(real, ['docs/contributing/project-intent.md'])[0]?.tier).toBe('low');
  // The command test cannot change these two: its run reads them.
  expect(Tiers.classify(real, ['.clutch/risk.yaml', 'tools/guardrail-files.json'])).toMatchObject([
    { tier: 'medium' },
    { tier: 'medium' },
  ]);
});

test("this repository's risk file holds the owner's login and a workflow grant, by line", () => {
  const file = path.join(import.meta.dir, '../../../../.clutch/risk.yaml');
  const { config: real } = Tiers.validateRiskConfig(parse(readFileSync(file, 'utf-8')));
  if (!real) {
    throw new Error('.clutch/risk.yaml is not valid');
  }
  const tierFor = (name: string, line: string) =>
    Tiers.classify(real, [name], new Map([[name, [line]]]))[0]?.tier;
  expect(tierFor('clutch.yaml', '  owner: someone')).toBe('one-way-door');
  for (const line of ['automerge:', '  step: medium', '  mode: on', '  ci: adopted']) {
    expect(tierFor('clutch.yaml', line)).toBe('medium');
  }
  const workflow = '.github/workflows/ci.yml';
  for (const line of ['permissions:', '  contents: read', '  pull-requests: none']) {
    expect(tierFor(workflow, line)).toBe('medium');
  }
  for (const line of ['  contents: write', 'permissions: write-all', '  id-token: write']) {
    expect(tierFor(workflow, line)).toBe('one-way-door');
  }
});

test('a rule with journeys holds until each one exists', () => {
  const rule = { journeys: ['sign-in', 'sign-up'] };
  const plain = {};
  expect(Tiers.heldRules([rule, plain], new Set(['sign-in']))).toEqual([rule, plain]);
  expect(Tiers.heldRules([rule, plain], new Set(['sign-in', 'sign-up']))).toEqual([plain]);
});

test('journeysPresent names each file and its Core line', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'risk-journeys-'));
  try {
    await mkdir(path.join(root, 'features/a/journeys'), { recursive: true });
    await writeFile(
      path.join(root, 'features/a/journeys/first-visit.journey.ts'),
      '/**\n * Core: sign-up\n */\n',
    );
    expect(
      [
        ...Catalog.journeysPresent(
          [...new Bun.Glob('features/*/journeys/*').scanSync(root)].map((journeyFile) => ({
            file: journeyFile,
            source: readFileSync(path.join(root, journeyFile), 'utf-8'),
          })),
        ),
      ].toSorted(),
    ).toEqual(['first-visit', 'sign-up']);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('journeysPresent gives the names of the shared fixture', async () => {
  const fixture = JSON.parse(
    readFileSync(
      path.join(import.meta.dir, '../../../../tools/testing/journeys-present-fixture.json'),
      'utf-8',
    ),
  ) as { files: globalThis.Record<string, string>; expected: string[] };
  const root = await mkdtemp(path.join(tmpdir(), 'risk-journeys-fixture-'));
  try {
    for (const [name, content] of Object.entries(fixture.files)) {
      await mkdir(path.join(root, path.dirname(name)), { recursive: true });
      await writeFile(path.join(root, name), content);
    }
    expect(
      [
        ...Catalog.journeysPresent(
          [...new Bun.Glob('features/*/journeys/*').scanSync(root)].map((journeyFile) => ({
            file: journeyFile,
            source: readFileSync(path.join(root, journeyFile), 'utf-8'),
          })),
        ),
      ].toSorted(),
    ).toEqual(fixture.expected);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
