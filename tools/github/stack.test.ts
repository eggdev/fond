import { expect, test } from 'bun:test';

import * as Stack from '@tools/github/stack';

test('the pinned gh comes from mise.toml, and the running one from gh --version', () => {
  expect(Stack.pinnedGh('[tools]\n# The GitHub CLI.\ngh = "2.103.3"\nbun = "1.4.2"\n')).toBe(
    '2.103.3',
  );
  expect(Stack.pinnedGh('[tools]\nbun = "1.4.2"\n')).toBeUndefined();
  expect(Stack.ghVersion('gh version 2.45.0 (2026-03-17 Ubuntu)\nhttps://github.com/cli/cli')).toBe(
    '2.45.0',
  );
});

const prs: Record<string, { number: number; base: string }> = {
  'cl-003': { number: 8, base: 'main' },
  'cl-004': { number: 9, base: 'cl-003' },
  'cl-007': { number: 10, base: 'cl-004' },
  'cl-012': { number: 13, base: 'cl-011' },
};
const lookup = (branch: string) => Promise.resolve(prs[branch]);

test('the open PRs under a base run from the bottom PR up to the base', async () => {
  expect(await Stack.openBelow('cl-007', 'main', lookup)).toEqual({
    below: [8, 9, 10],
    root: 'main',
  });
  expect(await Stack.openBelow('main', 'main', lookup)).toEqual({ below: [], root: 'main' });
});

test('a base with no open PR, such as a merged branch, ends the chain there', async () => {
  expect(await Stack.openBelow('cl-011', 'main', lookup)).toEqual({ below: [], root: 'cl-011' });
  expect(await Stack.openBelow('cl-012', 'main', lookup)).toEqual({ below: [13], root: 'cl-011' });
});
