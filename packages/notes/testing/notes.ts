import * as Access from '@repo/access/service/access';
import * as TestingAccess from '@repo/access/testing/access';
import * as Server from '@repo/notes/runtime/server.server';
import * as Jobs from '@repo/sync/service/jobs';
import { DatabaseTest } from '@repo/sync/testing/database';
import { Layer } from 'effect';

/** A fresh in-memory database with the notes tables, and the access tables that its checks read. */
export const NotesDatabaseTest = () =>
  DatabaseTest(TestingAccess.accessTables, Server.migrateNotes);

/**
 * The `SyncGroups` seam that the notes server changes use for their access
 * rule, and the outbox, over a fresh in-memory database.
 */
export const NotesTest = () =>
  Layer.provideMerge(
    Layer.mergeAll(Access.SyncGroupsFromAccess, Jobs.OutboxLive),
    NotesDatabaseTest(),
  );
