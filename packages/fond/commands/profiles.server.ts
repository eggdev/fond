import * as Access from '@repo/access/contract/access';
import * as Crud from '@repo/fond/contract/crud';
import * as Contract from '@repo/fond/contract/fond';
import * as RepoProfile from '@repo/fond/repo/household-profile';
import { serverChange } from '@repo/sync/commands/server-change.server';
import { Clock, Effect } from 'effect';

/** Creates or updates a household member profile in its authorized space. */
export const upsertProfileServer = serverChange(Contract.upsertProfile, {
  group: (input, { db, actor }) =>
    RepoProfile.findHouseholdProfile(db, actor.organizationId, input.id).pipe(
      Effect.map((existing) => Access.spaceGroup.of(existing ? existing.spaceId : input.spaceId)),
    ),
  run: (input, { db, actor }) =>
    Effect.gen(function* () {
      const existing = yield* RepoProfile.findHouseholdProfile(db, actor.organizationId, input.id);
      const now = new Date(yield* Clock.currentTimeMillis);
      const record = Crud.upsertedProfile(existing ? RepoProfile.toRecord(existing) : undefined, {
        ...input,
        at: now.toISOString(),
      });
      const stored = yield* RepoProfile.upsertHouseholdProfile(
        db,
        RepoProfile.toRow(record, actor.organizationId),
      );
      return [RepoProfile.toChange(stored)];
    }),
});
