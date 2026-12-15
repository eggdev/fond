import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import * as Findings from '@tools/findings';
import { inRepo } from '@tools/testing/in-repo';

test('the list of finding checks names each check that writes findings', () => {
  const writers = [...new Bun.Glob('check-*.ts').scanSync({ cwd: import.meta.dir })]
    .filter((file) => !file.endsWith('.test.ts'))
    .filter((file) =>
      readFileSync(path.join(import.meta.dir, file), 'utf-8').includes('writeFindings('),
    )
    .map((file) => file.slice(0, -'.ts'.length));
  expect(writers.toSorted()).toEqual(Findings.findingChecks.toSorted());
});

test('a findings file that does not parse is left out, so its check reads as missing', async () => {
  const read = await inRepo({ 'tmp/check-findings/check-x.json': '[{"id":' }, (root) => {
    Findings.writeFindings(root, 'check-y', []);
    return Findings.readFindings(root);
  });
  expect(read).toEqual({ 'check-y': [] });
});

const finding = {
  id: 'check-x/too-long',
  file: 'docs/a.md',
  problem: 'the line is too long.',
  fix: 'Split it.',
};

test('the text form names the file, the problem and the fix', () => {
  expect(Findings.formatFinding(finding)).toBe('docs/a.md: the line is too long. Split it.');
  expect(Findings.formatFinding({ ...finding, line: 12 })).toBe(
    'docs/a.md:12: the line is too long. Split it.',
  );
});

test('a problem that already says the fix prints alone, and a long problem puts the fix on its own line', () => {
  expect(Findings.formatFinding({ ...finding, fix: '' })).toBe('docs/a.md: the line is too long.');
  expect(
    Findings.formatFinding({ ...finding, problem: 'two lines are too long.\n  12\n  14' }),
  ).toBe('docs/a.md: two lines are too long.\n  12\n  14\n  Split it.');
});

test('each check writes its findings to a file, and a collection reads them by check name', async () => {
  const read = await inRepo({}, (root) => {
    Findings.writeFindings(root, 'check-y', []);
    Findings.writeFindings(root, 'check-x', [finding]);
    const both = Findings.readFindings(root);
    Findings.clearFindings(root);
    return { both, after: Findings.readFindings(root) };
  });
  expect(read.both).toEqual({ 'check-x': [finding], 'check-y': [] });
  expect(Object.keys(read.both)).toEqual(['check-x', 'check-y']);
  expect(read.after).toEqual({});
});
