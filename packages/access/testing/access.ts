import * as Server from '@repo/access/runtime/server.server';
import * as Access from '@repo/access/service/access';
import type { SqlDatabase } from '@repo/sync/service/database';
import { DatabaseTest } from '@repo/sync/testing/database';
import { Layer } from 'effect';

/** The access tables, for the test database of a package that runs access checks. */
export function accessTables(db: SqlDatabase) {
  return Server.migrateAccess(db);
}

/**
 * `Access`, and the `SyncGroups` seam that each server change uses for its
 * access rule, over a fresh in-memory database with the access tables.
 */
export const AccessTest = () =>
  Layer.provideMerge(Access.SyncGroupsFromAccess, DatabaseTest(Server.migrateAccess));
