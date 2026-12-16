import * as Access from '@repo/access/contract/access';
import * as Crud from '@repo/fond/contract/crud';
import * as Contract from '@repo/fond/contract/fond';
import * as PersonalContract from '@repo/fond/contract/personal';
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

/** Deletes a household member profile while keeping at least one profile in the space. */
export const deleteProfileServer = serverChange(PersonalContract.deleteProfile, {
  group: (input, { db, actor }) =>
    RepoProfile.findHouseholdProfile(db, actor.organizationId, input.id).pipe(
      Effect.map((existing) => (existing ? Access.spaceGroup.of(existing.spaceId) : null)),
    ),
  run: (input, { db, actor, refuse }) =>
    Effect.gen(function* () {
      const existing = yield* RepoProfile.findHouseholdProfile(db, actor.organizationId, input.id);
      if (!existing) {
        return yield* refuse('not-found', 'This household profile does not exist.');
      }
      const profiles = yield* RepoProfile.listHouseholdProfiles(
        db,
        actor.organizationId,
        existing.spaceId,
      );
      if (profiles.length <= 1) {
        return [];
      }
      const removed = yield* RepoProfile.deleteHouseholdProfile(db, existing);
      return [RepoProfile.toDeleteChange(removed)];
    }),
});
