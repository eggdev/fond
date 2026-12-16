import { expect, test } from 'bun:test';

import * as Baseline from '@/doctor/baseline';
import * as GitRepo from '@/testing/git-repo';

test('the baseline sorts ids, keeps the old value for an unknown, and rises freely', () => {
  expect(
    Baseline.nextBaseline(
      [
        { id: 'codeowners', status: 'present' },
        { id: 'protected_main', status: 'unknown' },
        { id: 'changed_scope_check', status: 'present' },
      ],
      { protected_main: 'present', changed_scope_check: 'partial' },
    ),
  ).toEqual({ changed_scope_check: 'present', codeowners: 'present', protected_main: 'present' });
});

test('a downgrade needs allowDowngrade', () => {
  const drop = [{ id: 'codeowners', status: 'missing' as const }];
  expect(() => Baseline.nextBaseline(drop, { codeowners: 'present' })).toThrow(
    'The baseline only moves up. These would go down: codeowners present -> missing.',
  );
  expect(Baseline.nextBaseline(drop, { codeowners: 'present' }, true)).toEqual({
    codeowners: 'missing',
  });
});

test('a repository without a baseline reads as none, and a written one reads back', async () => {
  await using repo = await GitRepo.gitRepo({ '.clutch/.gitkeep': '' }, { git: false });
  expect(await Baseline.readBaseline(repo.root)).toBeUndefined();
  await Baseline.writeBaseline(repo.root, { codeowners: 'present' });
  expect(await Baseline.readBaseline(repo.root)).toEqual({ codeowners: 'present' });
});
