import { expect, test } from 'bun:test';

import type { Access } from '@repo/sync/contract/command';
import * as ContractCommand from '@repo/sync/contract/command';
import { compareManifests } from '@repo/sync/contract/compatibility';
import * as Define from '@repo/sync/contract/define';
import type { Contract } from '@repo/sync/contract/define';
import * as ContractFields from '@repo/sync/contract/fields';
import type { Fields } from '@repo/sync/contract/fields';
import * as Groups from '@repo/sync/contract/groups';
import * as Manifest from '@repo/sync/contract/manifest';
import * as ContractRecord from '@repo/sync/contract/record';
import type { ReadTool } from '@repo/sync/contract/record';

const spaceGroup = Groups.defineGroup('space');
const organizationGroup = Groups.defineGroup('org');
const note = ContractRecord.record('Note', {
  fields: { id: 'string', spaceId: 'string', title: 'string' },
  groups: [spaceGroup.by('spaceId')],
});
const tool = { does: 'changes', idempotent: true, closed: true, says: 'Rename a note.' } as const;
const readNotes = { says: 'List the notes of a space.', fields: ['title'] } as const;
const renameInput = { id: 'string', title: ContractFields.text({ max: 200 }), at: 'now' } as const;
const rename = ContractCommand.command('notes/rename', {
  input: renameInput,
  waits: 'local',
  access: 'group',
  refuses: ['title-taken'],
  tool,
});
const space = ContractRecord.record('Space', {
  fields: { id: 'string', name: 'string' },
  groups: [organizationGroup.ofScope],
});
const notes = Define.defineContract('notes', {
  records: [note],
  commands: [rename],
  loads: [ContractRecord.load('notes/of-space', note, spaceGroup, { tool: readNotes })],
});

/** The changes from the notes contract to one with other parts, as `door id` strings. */
function changesTo(parts: Pick<Contract, 'records' | 'commands' | 'loads'>) {
  const next = Define.defineContract('notes', parts);
  return compareManifests(Manifest.manifestOf([notes]), Manifest.manifestOf([next])).map(
    (change) => `${change.door} ${change.id}`,
  );
}

const base = { waits: 'local', access: 'group', refuses: ['title-taken'], tool } as const;

/** The changes between two inputs of the rename command, as `door id` strings. */
function inputChanges(before: Fields, after: Fields): string[] {
  const old = Define.defineContract('notes', {
    records: [note],
    commands: [ContractCommand.command('notes/rename', { ...base, input: before })],
    loads: notes.loads,
  });
  const next = Define.defineContract('notes', {
    records: [note],
    commands: [ContractCommand.command('notes/rename', { ...base, input: after })],
    loads: notes.loads,
  });
  return compareManifests(Manifest.manifestOf([old]), Manifest.manifestOf([next])).map(
    (change) => `${change.door} ${change.id}`,
  );
}

/** A rename command with the access and the permission given. */
function renameAs(who: Access, permission?: string) {
  return ContractCommand.command('notes/rename', {
    input: renameInput,
    waits: 'local',
    access: who,
    ...(permission === undefined ? {} : { permission }),
    refuses: ['title-taken'],
    tool,
  });
}

test('the same manifest has no change', () => {
  expect(compareManifests(Manifest.manifestOf([notes]), Manifest.manifestOf([notes]))).toEqual([]);
});

test('a change that an installed build survives is two-way', () => {
  const pinned = ContractRecord.record('Note', {
    fields: { id: 'string', spaceId: 'string', title: 'string', pinned: 'boolean?' },
    groups: [spaceGroup.by('spaceId')],
  });
  const wider = ContractCommand.command('notes/rename', {
    ...base,
    input: { id: 'string', title: ContractFields.text({ max: 300 }), at: 'now', note: 'string?' },
    waits: 'server',
    refuses: [],
  });
  const archive = ContractCommand.command('notes/archive', { ...base, input: { id: 'string' } });
  expect(changesTo({ records: [pinned, space], commands: [wider, archive], loads: [] })).toEqual([
    'two-way command-added:notes/archive',
    'two-way command-input-added:notes/rename.note',
    'two-way command-input-changed:notes/rename.title',
    'two-way command-refusals-changed:notes/rename',
    'two-way command-waits-changed:notes/rename',
    'two-way load-removed:notes/of-space',
    'two-way record-added:Space',
    'two-way record-field-added:Note.pinned',
  ]);
});

test('a change that strands an installed build is one-way', () => {
  const moved = ContractRecord.record('Note', {
    fields: { id: 'string', spaceId: 'string', title: 'number', rank: 'number' },
    groups: [organizationGroup.ofScope],
  });
  const stricter = ContractCommand.command('notes/rename', {
    ...base,
    input: { id: 'string', title: ContractFields.text({ max: 100 }), at: 'now', reason: 'string' },
    access: 'organization',
    tool: 'none',
  });
  expect(changesTo({ records: [moved], commands: [stricter], loads: notes.loads })).toEqual([
    'one-way command-access-changed:notes/rename',
    'one-way command-input-added:notes/rename.reason',
    'one-way command-input-changed:notes/rename.title',
    'one-way command-tool-removed:notes/rename',
    'one-way record-field-added:Note.rank',
    'one-way record-field-changed:Note.title',
    'one-way record-groups-changed:Note',
  ]);
  expect(changesTo({ records: [], commands: [], loads: [] })).toEqual([
    'one-way command-removed:notes/rename',
    'two-way load-removed:notes/of-space',
    'one-way record-removed:Note',
  ]);
});

test('a record changes two-way only by an added field that may be left out', () => {
  const parts = { records: [note], commands: [rename], loads: notes.loads };
  const withRank = ContractRecord.record('Note', {
    fields: { id: 'string', spaceId: 'string', title: 'string', rank: 'number' },
    groups: [spaceGroup.by('spaceId')],
  });
  const withoutTitle = ContractRecord.record('Note', {
    fields: { id: 'string', spaceId: 'string' },
    groups: [spaceGroup.by('spaceId')],
  });
  const retitled = ContractRecord.record('Note', {
    fields: { id: 'string', spaceId: 'string', title: 'string?' },
    groups: [spaceGroup.by('spaceId')],
  });
  expect(changesTo({ ...parts, records: [withRank] })).toEqual([
    'one-way record-field-added:Note.rank',
  ]);
  expect(changesTo({ ...parts, records: [withoutTitle] })).toEqual([
    'one-way record-field-removed:Note.title',
  ]);
  expect(changesTo({ ...parts, records: [retitled] })).toEqual([
    'one-way record-field-changed:Note.title',
  ]);
});

test('a command input takes each old value in two-way changes, and fewer values in one-way ones', () => {
  expect(inputChanges({ amount: 'integer' }, { amount: 'number' })).toEqual([
    'two-way command-input-changed:notes/rename.amount',
  ]);
  expect(inputChanges({ amount: 'number' }, { amount: 'integer' })).toEqual([
    'one-way command-input-changed:notes/rename.amount',
  ]);
  expect(inputChanges({ title: 'string' }, { title: 'string?' })).toEqual([
    'two-way command-input-changed:notes/rename.title',
  ]);
  expect(inputChanges({ title: 'string?' }, { title: 'string' })).toEqual([
    'one-way command-input-changed:notes/rename.title',
  ]);
  expect(inputChanges({ title: 'string' }, { title: 'json' })).toEqual([
    'two-way command-input-changed:notes/rename.title',
  ]);
  expect(inputChanges({ title: 'number' }, { title: 'string' })).toEqual([
    'one-way command-input-changed:notes/rename.title',
  ]);
  expect(
    inputChanges(
      { status: ContractFields.oneOf('a', 'b') },
      { status: ContractFields.oneOf('a', 'b', 'c') },
    ),
  ).toEqual(['two-way command-input-changed:notes/rename.status']);
  expect(
    inputChanges(
      { status: ContractFields.oneOf('a', 'b', 'c') },
      { status: ContractFields.oneOf('a', 'b') },
    ),
  ).toEqual(['one-way command-input-changed:notes/rename.status']);
  expect(
    inputChanges(
      { title: ContractFields.text({ max: 5, min: 2 }) },
      { title: ContractFields.text({ max: 5, min: 1 }) },
    ),
  ).toEqual(['two-way command-input-changed:notes/rename.title']);
  expect(
    inputChanges(
      { title: ContractFields.text({ max: 5, min: 2 }) },
      { title: ContractFields.text({ max: 5, min: 3 }) },
    ),
  ).toEqual(['one-way command-input-changed:notes/rename.title']);
  expect(
    inputChanges(
      { title: ContractFields.text({ max: 5 }) },
      { title: ContractFields.text({ max: 10 }) },
    ),
  ).toEqual(['two-way command-input-changed:notes/rename.title']);
  expect(
    inputChanges(
      { title: ContractFields.text({ max: 10 }) },
      { title: ContractFields.text({ max: 5 }) },
    ),
  ).toEqual(['one-way command-input-changed:notes/rename.title']);
});

test('a list or a shape widens when its parts widen, and a new required shape field is one-way', () => {
  expect(
    inputChanges(
      { lines: ContractFields.list(ContractFields.shape({ label: 'string' })) },
      { lines: ContractFields.list(ContractFields.shape({ label: 'string', note: 'string?' })) },
    ),
  ).toEqual(['two-way command-input-changed:notes/rename.lines']);
  expect(
    inputChanges(
      { lines: ContractFields.list(ContractFields.shape({ label: 'string' })) },
      { lines: ContractFields.list(ContractFields.shape({ label: 'string', cents: 'integer' })) },
    ),
  ).toEqual(['one-way command-input-changed:notes/rename.lines']);
  expect(
    inputChanges({ tags: ContractFields.list('string') }, { tags: ContractFields.list('json') }),
  ).toEqual(['two-way command-input-changed:notes/rename.tags']);
});

test('a change of who may run a command, or of its permission, is one-way', () => {
  expect(
    compareManifests(
      Manifest.manifestOf([notes]),
      Manifest.manifestOf([
        Define.defineContract('notes', {
          records: [note],
          commands: [renameAs('organization')],
          loads: notes.loads,
        }),
      ]),
    ).map((change) => `${change.door} ${change.id}`),
  ).toEqual(['one-way command-access-changed:notes/rename']);
  const before = Define.defineContract('notes', {
    records: [note],
    commands: [renameAs('group')],
    loads: notes.loads,
  });
  const after = Define.defineContract('notes', {
    records: [note],
    commands: [renameAs('group', 'project:publish')],
    loads: notes.loads,
  });
  expect(
    compareManifests(Manifest.manifestOf([before]), Manifest.manifestOf([after])).map(
      (change) => `${change.door} ${change.id}`,
    ),
  ).toEqual(['one-way command-access-changed:notes/rename']);
});

test('a change of waits, refusals, or of the tool of a command is two-way, and no tool is one-way', () => {
  expect(
    changesTo({
      records: [note],
      commands: [
        ContractCommand.command('notes/rename', {
          ...base,
          input: renameInput,
          waits: 'server',
          refuses: ['name-taken'],
          tool: { ...tool, says: 'Change the title of a note.' },
        }),
      ],
      loads: notes.loads,
    }),
  ).toEqual([
    'two-way command-refusals-changed:notes/rename',
    'two-way command-tool-changed:notes/rename',
    'two-way command-waits-changed:notes/rename',
  ]);
  expect(
    changesTo({
      records: [note],
      commands: [
        ContractCommand.command('notes/rename', { ...base, input: renameInput, tool: 'none' }),
      ],
      loads: notes.loads,
    }),
  ).toEqual(['one-way command-tool-removed:notes/rename']);
});

/** The changes from the notes contract to one whose load function reads with the tool given. */
function loadChangesTo(read: ReadTool<'id' | 'spaceId' | 'title'> | 'none') {
  return changesTo({
    records: [note],
    commands: [rename],
    loads: [ContractRecord.load('notes/of-space', note, spaceGroup, { tool: read })],
  });
}

test('a load function that stops being a tool is one-way, and another change of its tool is two-way', () => {
  expect(loadChangesTo('none')).toEqual(['one-way load-tool-removed:notes/of-space']);
  expect(loadChangesTo({ says: 'List the notes.', fields: ['title'] })).toEqual([
    'two-way load-tool-changed:notes/of-space',
  ]);
  expect(loadChangesTo({ says: 'List the notes of a space.', fields: ['spaceId'] })).toEqual([
    'two-way load-tool-changed:notes/of-space',
  ]);
});

test('a load function that loads another record or group is two-way', () => {
  const other = ContractRecord.record('Tag', {
    fields: { id: 'string', title: 'string' },
    groups: [spaceGroup.by('id')],
  });
  const parts = { records: [note, other], commands: [rename], loads: [] };
  expect(
    changesTo({
      ...parts,
      loads: [ContractRecord.load('notes/of-space', other, spaceGroup, { tool: readNotes })],
    }),
  ).toEqual(['two-way load-changed:notes/of-space', 'two-way record-added:Tag']);
});
