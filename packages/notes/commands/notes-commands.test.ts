import { expect, test } from 'bun:test';

import { createSpaceServer } from '@repo/access/commands/create-space.server';
import * as Actor from '@repo/identity/testing/actor';
import { createNoteServer } from '@repo/notes/commands/create-note.server';
import { deleteNoteServer } from '@repo/notes/commands/delete-note.server';
import { renameNoteServer } from '@repo/notes/commands/rename-note.server';
import * as Notes from '@repo/notes/contract/notes';
import * as RepoNotes from '@repo/notes/repo/notes';
import { notesClient } from '@repo/notes/runtime/client';
import * as TestingNotes from '@repo/notes/testing/notes';
import * as Pool from '@repo/sync/runtime/pool';
import { Database } from '@repo/sync/service/database';
import type { Outbox } from '@repo/sync/service/jobs';
import type { SyncGroups } from '@repo/sync/service/sync-groups';
import * as PoolState from '@repo/sync/testing/pool-state';
import { Effect } from 'effect';

const at = '2026-10-28T12:00:00.000Z';

test('the local changes create and rename a note in the pool at once', () => {
  const pool = Pool.createPool(notesClient.localChanges, notesClient.contract);
  pool.run(Notes.createNote, { id: 'n1', spaceId: 'general', title: 'Draft', at });
  pool.run(Notes.renameNote, { id: 'n1', title: 'Final', at });
  expect(pool.get(Notes.noteRecord, 'n1')?.title).toBe('Final');
});

test('a screen gives no ID and no time: the pool stamps the new note', () => {
  const pool = Pool.createPool(notesClient.localChanges, notesClient.contract, {
    stamps: PoolState.testStamps(at),
  });
  pool.run(Notes.createNote, { spaceId: 'general', title: 'Draft' });
  // The transaction took `id-1`, so the note got `id-2`.
  expect(pool.get(Notes.noteRecord, 'id-2')).toEqual({
    id: 'id-2',
    spaceId: 'general',
    title: 'Draft',
    createdAt: at,
    updatedAt: at,
  });
});

function server<A, E>(program: Effect.Effect<A, E, Database | Outbox | SyncGroups>) {
  return Effect.runPromise(program.pipe(Effect.provide(TestingNotes.NotesTest())));
}

test('the server changes write the owner record and return the change for clients', async () => {
  const [created, renamed, stored] = await server(
    Effect.gen(function* () {
      const db = yield* Database;
      const actor = Actor.testActor;
      const first = yield* createNoteServer.run(
        { id: 'n1', spaceId: 'general', title: 'Draft', at },
        { db, actor },
      );
      const second = yield* renameNoteServer.run({ id: 'n1', title: 'Final', at }, { db, actor });
      return [first, second, yield* RepoNotes.findNote(db, actor.organizationId, 'n1')];
    }),
  );
  expect(created.map((change) => change.id)).toEqual(['n1']);
  expect(renamed[0]?.data).toMatchObject({ title: 'Final' });
  expect(stored?.title).toBe('Final');
});

test('a repeated create returns the stored note, and keeps its first title', async () => {
  const [first, repeat] = await server(
    Effect.gen(function* () {
      const db = yield* Database;
      const actor = Actor.testActor;
      const run = (title: string) =>
        createNoteServer.run({ id: 'n1', spaceId: 'general', title, at }, { db, actor });
      return [yield* run('Draft'), yield* run('Other')];
    }),
  );
  expect(repeat).toEqual(first);
  expect(repeat[0]?.data).toMatchObject({ title: 'Draft' });
});

test('the server rejects a rename of a missing note and a title that is too long', async () => {
  const reasons = await server(
    Effect.gen(function* () {
      const db = yield* Database;
      const actor = Actor.testActor;
      const missing = yield* renameNoteServer
        .run({ id: 'none', title: 'x', at }, { db, actor })
        .pipe(Effect.flip);
      const long = yield* createNoteServer
        .run({ id: 'n2', spaceId: 'general', title: 'x'.repeat(201), at }, { db, actor })
        .pipe(Effect.flip);
      return [missing, long];
    }),
  );
  expect(reasons).toMatchObject([
    { _tag: 'CommandRejected', code: 'not-found', reason: 'This record does not exist.' },
    {
      _tag: 'CommandRejected',
      code: 'invalid-input',
      reason: 'The input of notes/create is not valid.',
    },
  ]);
});

test('only a member of a space can write a note there, and the note is in its space group', async () => {
  const [outsider, member] = await server(
    Effect.gen(function* () {
      const db = yield* Database;
      yield* createSpaceServer.run(
        { id: 'design', name: 'Design', at },
        { db, actor: Actor.testActor },
      );
      const other = { ...Actor.testActor, userId: 'user-other' };
      const refused = yield* createNoteServer
        .run({ id: 'n3', spaceId: 'design', title: 'Secret', at }, { db, actor: other })
        .pipe(Effect.flip);
      const written = yield* createNoteServer.run(
        { id: 'n4', spaceId: 'design', title: 'Plan', at },
        { db, actor: Actor.testActor },
      );
      return [refused, written];
    }),
  );
  expect(outsider).toMatchObject({ code: 'forbidden', reason: 'You may not change records here.' });
  expect(globalThis.Array.isArray(member) && member[0]?.groups).toEqual(['space:design']);
});

test('local CRUD preserves unrelated records and repeated create keeps the first note', () => {
  const pool = Pool.createPool(notesClient.localChanges, notesClient.contract);
  pool.run(Notes.createNote, { id: 'n1', spaceId: 'general', title: 'Draft', at });
  pool.run(Notes.createNote, { id: 'n2', spaceId: 'general', title: 'Keep', at });
  const other = pool.get(Notes.noteRecord, 'n2');
  pool.run(Notes.createNote, {
    id: 'n1',
    spaceId: 'other',
    title: 'Overwrite',
    at: '2026-10-29T12:00:00.000Z',
  });
  expect(pool.get(Notes.noteRecord, 'n1')).toMatchObject({
    title: 'Draft',
    spaceId: 'general',
    createdAt: at,
    updatedAt: at,
  });
  const later = '2026-10-30T12:00:00.000Z';
  pool.run(Notes.renameNote, { id: 'n1', title: 'Edited', at: later });
  expect(pool.get(Notes.noteRecord, 'n1')).toEqual({
    id: 'n1',
    spaceId: 'general',
    title: 'Edited',
    createdAt: at,
    updatedAt: later,
  });
  pool.run(Notes.renameNote, { id: 'missing', title: 'No record', at });
  expect(pool.get(Notes.noteRecord, 'missing')).toBeUndefined();
  const deletion = pool.run(Notes.deleteNote, { id: 'n1', at });
  expect(pool.get(Notes.noteRecord, 'n1')).toBeUndefined();
  pool.settle([
    {
      transactionId: deletion,
      status: 'rejected',
      syncId: null,
      reason: 'Refused',
      code: 'forbidden',
    },
  ]);
  expect(pool.get(Notes.noteRecord, 'n1')?.title).toBe('Edited');
  pool.run(Notes.deleteNote, { id: 'n1', at: later });
  pool.run(Notes.deleteNote, { id: 'n1', at: later });
  expect(pool.get(Notes.noteRecord, 'n1')).toBeUndefined();
  expect(pool.get(Notes.noteRecord, 'n2')).toEqual(other);
});

test('server deletion is scoped, emits a tombstone, and keeps the other note', async () => {
  const result = await server(
    Effect.gen(function* () {
      const db = yield* Database;
      const actor = Actor.testActor;
      yield* createSpaceServer.run({ id: 'private', name: 'Private', at }, { db, actor });
      for (const id of ['delete-me', 'keep-me']) {
        yield* createNoteServer.run({ id, spaceId: 'private', title: id, at }, { db, actor });
      }
      const foreign = yield* deleteNoteServer
        .run({ id: 'delete-me', at }, { db, actor: { ...actor, organizationId: 'another-org' } })
        .pipe(Effect.flip);
      const outsider = yield* deleteNoteServer
        .run({ id: 'delete-me', at }, { db, actor: { ...actor, userId: 'outsider' } })
        .pipe(Effect.flip);
      const before = yield* RepoNotes.findNote(db, actor.organizationId, 'delete-me');
      const changes = yield* deleteNoteServer.run({ id: 'delete-me', at }, { db, actor });
      const missing = yield* deleteNoteServer
        .run({ id: 'delete-me', at }, { db, actor })
        .pipe(Effect.flip);
      return {
        foreign,
        outsider,
        before,
        changes,
        missing,
        removed: yield* RepoNotes.findNote(db, actor.organizationId, 'delete-me'),
        kept: yield* RepoNotes.findNote(db, actor.organizationId, 'keep-me'),
      };
    }),
  );
  expect(result.foreign).toMatchObject({ code: 'not-found' });
  expect(result.outsider).toMatchObject({ code: 'forbidden' });
  expect(result.before?.title).toBe('delete-me');
  expect(result.changes).toHaveLength(1);
  expect(result.changes[0]).toMatchObject({
    action: 'delete',
    id: 'delete-me',
    groups: ['space:private'],
  });
  expect(result.missing).toMatchObject({ code: 'not-found' });
  expect(result.removed).toBeUndefined();
  expect(result.kept?.title).toBe('keep-me');
});

test('a repeated create checks the stored space, even when the input names an accessible space', async () => {
  const result = await server(
    Effect.gen(function* () {
      const db = yield* Database;
      const actor = Actor.testActor;
      yield* createSpaceServer.run({ id: 'private', name: 'Private', at }, { db, actor });
      yield* createNoteServer.run(
        { id: 'private-note', spaceId: 'private', title: 'Private title', at },
        { db, actor },
      );
      const refused = yield* createNoteServer
        .run(
          { id: 'private-note', spaceId: 'general', title: 'Overwrite', at },
          { db, actor: { ...actor, userId: 'outsider' } },
        )
        .pipe(Effect.flip);
      const kept = yield* RepoNotes.findNote(db, actor.organizationId, 'private-note');
      return { refused, kept };
    }),
  );
  expect(result.refused).toMatchObject({ code: 'forbidden' });
  expect(result.kept).toMatchObject({ spaceId: 'private', title: 'Private title' });
});
