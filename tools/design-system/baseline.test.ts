import { expect, test } from 'bun:test';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as Baseline from '@tools/design-system/baseline';
import type { Located } from '@tools/design-system/baseline';

const repo = path.resolve(import.meta.dir, '../..');

const finding = (file: string, rule: string, text: string): Located => ({
  file,
  rule,
  text,
  problem: text,
  fix: '',
});

test('compareBaseline fails a finding beyond its count, lowers a stale count and never raises one', () => {
  const baseline = {
    'a.ts': { 'r/one': { x: 2, y: 1 } },
    'b.ts': { 'r/one': { z: 1 }, 'lint/two': { w: 3 } },
  };
  const findings = [
    finding('a.ts', 'r/one', 'x'),
    finding('a.ts', 'r/one', 'x'),
    finding('a.ts', 'r/one', 'x'),
    finding('c.ts', 'r/one', 'new'),
  ];
  const { added, stale, next } = Baseline.compareBaseline(
    baseline,
    findings,
    (_, rule) => rule === 'r/one',
  );
  expect(added.map(({ file, text }) => `${file} ${text}`)).toEqual(['a.ts x', 'c.ts new']);
  expect(stale).toEqual([
    { file: 'a.ts', rule: 'r/one', text: 'y', from: 1, to: 0 },
    { file: 'b.ts', rule: 'r/one', text: 'z', from: 1, to: 0 },
  ]);
  expect(next).toEqual({ 'a.ts': { 'r/one': { x: 2 } }, 'b.ts': { 'lint/two': { w: 3 } } });
});

test('the baseline file round-trips sorted, and ruleTotals ranks rules by count', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'design-baseline-'));
  try {
    await mkdir(path.join(root, '.clutch'));
    const counts = Baseline.tally([
      finding('b.ts', 'r/two', 'q'),
      finding('a.ts', 'r/one', 'x'),
      finding('a.ts', 'r/one', 'x'),
      finding('a.ts', 'r/two', 'p'),
    ]);
    Baseline.writeBaseline(root, counts);
    expect(Baseline.readBaseline(root)).toEqual({
      'a.ts': { 'r/one': { x: 2 }, 'r/two': { p: 1 } },
      'b.ts': { 'r/two': { q: 1 } },
    });
    expect(Object.keys(Baseline.readBaseline(root))).toEqual(['a.ts', 'b.ts']);
    expect(Baseline.ruleTotals(counts)).toEqual([
      ['r/one', 2],
      ['r/two', 2],
    ]);
    expect(Baseline.readBaseline(path.join(root, 'missing'))).toEqual({});
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('lintFindings names each design finding by the source text of its span, past multi-byte text', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'design-lint-'));
  try {
    await symlink(path.join(repo, 'node_modules'), path.join(root, 'node_modules'));
    await mkdir(path.join(root, 'features/notes/web'), { recursive: true });
    await writeFile(path.join(root, 'package.json'), '{ "workspaces": ["features/*"] }');
    await writeFile(
      path.join(root, 'oxlint.config.ts'),
      `export default ${JSON.stringify({
        plugins: [],
        jsPlugins: [
          { name: 'repo-classes', specifier: path.join(repo, 'tools/lint/class-policy.mjs') },
        ],
        rules: {
          'repo-classes/no-transition-all': 'error',
          'repo-classes/no-dark-variant': 'error',
        },
      })};\n`,
    );
    await writeFile(
      path.join(root, 'features/notes/web/screen.ts'),
      "const note = 'café — naïve';\nexport const view = (h) => [note, h.div.class('p-2  transition-all dark:bg-fg')];\n",
    );
    const found = Baseline.lintFindings(root, [
      'features/notes/web/screen.ts',
      'features/notes/web/gone.ts',
    ]);
    expect(
      found.map(({ file, rule, text, line }) => `${file}:${line} ${rule} ${text}`).toSorted(),
    ).toEqual([
      'features/notes/web/screen.ts:2 repo-classes/no-dark-variant dark:bg-fg',
      'features/notes/web/screen.ts:2 repo-classes/no-transition-all transition-all',
    ]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
