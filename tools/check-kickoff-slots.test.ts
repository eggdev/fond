import { expect, test } from 'bun:test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import * as CheckKickoffSlots from '@tools/check-kickoff-slots';
import { inRepo } from '@tools/testing/in-repo';

const issue = (id: string, status: string) =>
  `---\nid: ${id}\ntitle: 'One'\nphase: P1\nstatus: ${status}\ndepends_on: []\npr: ''\nowner: agent\n---\n\n# ${id}: One\n`;

const docs = {
  'docs/contributing/operations/rollback.md':
    '# Rollback\n\n<!-- kickoff: The rollback commands. -->\n\n<!-- kickoff: The rollback order. -->\n',
  'docs/users/intro.md': '# Intro\n\n<!-- kickoff: Who it is for. -->\n',
};

test('a slot names an id only in the deferred form', () => {
  expect(CheckKickoffSlots.deferredTo('deferred to CL-012: The rollback commands.')).toBe('CL-012');
  expect(CheckKickoffSlots.deferredTo('The rollback commands, see CL-012.')).toBeNull();
});

test('defer rewrites the open slots of the named files, and a second run changes nothing', async () => {
  await inRepo({ ...docs, '.clutch/issues/CL-012.md': issue('CL-012', 'todo') }, async (root) => {
    const first = await CheckKickoffSlots.deferSlots(root, 'CL-012', [
      'docs/contributing/operations/rollback.md',
    ]);
    expect(first.map((s) => s.line)).toEqual([3, 5]);
    expect(
      await readFile(path.join(root, 'docs/contributing/operations/rollback.md'), 'utf-8'),
    ).toBe(
      '# Rollback\n\n<!-- kickoff: deferred to CL-012: The rollback commands. -->\n\n<!-- kickoff: deferred to CL-012: The rollback order. -->\n',
    );
    expect(
      await CheckKickoffSlots.deferSlots(root, 'CL-012', [
        'docs/contributing/operations/rollback.md',
      ]),
    ).toEqual([]);
    expect(await readFile(path.join(root, 'docs/users/intro.md'), 'utf-8')).toBe(
      docs['docs/users/intro.md'],
    );
    await expect(CheckKickoffSlots.deferSlots(root, 'CL-013')).rejects.toThrow(
      'CL-013.md does not exist',
    );
  });
});

test('after kickoff an open slot fails, and a deferred one passes while its issue is open', async () => {
  await inRepo({ ...docs, '.clutch/issues/CL-012.md': issue('CL-012', 'todo') }, async (root) => {
    await CheckKickoffSlots.deferSlots(root, 'CL-012', [
      'docs/contributing/operations/rollback.md',
    ]);
    const { pending, slots } = await CheckKickoffSlots.checkKickoffSlots(root);
    expect(pending).toBe(false);
    expect(CheckKickoffSlots.slotProblems(root, slots)).toEqual([
      'docs/users/intro.md:3: Who it is for.',
    ]);
    await CheckKickoffSlots.deferSlots(root, 'CL-012');
    const after = await CheckKickoffSlots.checkKickoffSlots(root);
    expect(CheckKickoffSlots.slotProblems(root, after.slots)).toEqual([]);
  });
});

test('a deferral needs an open issue file of .clutch/issues with that id', async () => {
  const files = {
    '.clutch/issues/CL-012.md': issue('CL-012', 'todo'),
    '.clutch/issues/CL-013.md': issue('CL-013', '"done"'),
    '.clutch/issues/CL-014.md': issue('CL-015', 'todo'),
    '.clutch/issues/CL-0016.md': issue('CL-0016', 'todo'),
    '.clutch/issues/SHOP-1000.md': issue('SHOP-1000', 'todo'),
    '.clutch/issues/CL-017.md': '# CL-017\n',
  };
  await inRepo(files, (root) => {
    expect(CheckKickoffSlots.deferralProblem(root, 'CL-012')).toBeNull();
    // A quoted status is the same status.
    expect(CheckKickoffSlots.deferralProblem(root, 'CL-013')).toBe(
      'CL-013 is done, so fill the slot',
    );
    expect(CheckKickoffSlots.deferralProblem(root, 'CL-014')).toBe(
      '.clutch/issues/CL-014.md is not an issue with the id CL-014 and a status',
    );
    expect(CheckKickoffSlots.deferralProblem(root, 'CL-017')).toBe(
      '.clutch/issues/CL-017.md is not an issue with the id CL-017 and a status',
    );
    expect(CheckKickoffSlots.deferralProblem(root, 'CL-999')).toBe(
      '.clutch/issues/CL-999.md does not exist',
    );
    // A GitHub issue, a ticket or another tracker, and a zero-padded id.
    for (const id of ['#999999', 'SHOP-1000', 'ABC-12', 'CL-0016', '../CL-012']) {
      expect(CheckKickoffSlots.deferralProblem(root, id)).toBe(
        `${id} is no .clutch/issues id, which is CL- and 3 digits`,
      );
    }
  });
});

test('after kickoff a slot deferred to a done, missing or foreign id fails', async () => {
  const deferredDocs = {
    'docs/a.md': '<!-- kickoff: deferred to CL-012: One. -->\n',
    'docs/b.md': '<!-- kickoff: deferred to CL-013: Two. -->\n',
    'docs/c.md': '<!-- kickoff: deferred to #12: Three. -->\n',
  };
  await inRepo(
    { ...deferredDocs, '.clutch/issues/CL-012.md': issue('CL-012', 'done') },
    async (root) => {
      const { slots } = await CheckKickoffSlots.checkKickoffSlots(root);
      expect(CheckKickoffSlots.slotProblems(root, slots)).toEqual([
        'docs/a.md:1: deferred to CL-012: One. (CL-012 is done, so fill the slot)',
        'docs/b.md:1: deferred to CL-013: Two. (.clutch/issues/CL-013.md does not exist)',
        'docs/c.md:1: deferred to #12: Three. (#12 is no .clutch/issues id, which is CL- and 3 digits)',
      ]);
    },
  );
});
