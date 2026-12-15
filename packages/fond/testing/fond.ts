import * as Access from '@repo/access/service/access';
import * as TestingAccess from '@repo/access/testing/access';
import * as Server from '@repo/fond/runtime/server.server';
import * as Jobs from '@repo/sync/service/jobs';
import { DatabaseTest } from '@repo/sync/testing/database';
import { Layer } from 'effect';

/** A fresh in-memory database with the fond tables and access tables. */
export const FondDatabaseTest = () => DatabaseTest(TestingAccess.accessTables, Server.migrateFond);

/** The `SyncGroups` and `Outbox` layers over a fresh in-memory Fond database. */
export const FondTest = () =>
  Layer.provideMerge(
    Layer.mergeAll(Access.SyncGroupsFromAccess, Jobs.OutboxLive),
    FondDatabaseTest(),
  );
