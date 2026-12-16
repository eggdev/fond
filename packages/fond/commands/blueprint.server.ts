import * as Access from '@repo/access/contract/access';
import * as Crud from '@repo/fond/contract/crud';
import * as Contract from '@repo/fond/contract/fond';
import * as PersonalContract from '@repo/fond/contract/personal';
import * as RepoCheckin from '@repo/fond/repo/daily-checkin';
import * as RepoMealVote from '@repo/fond/repo/meal-vote';
import { serverChange } from '@repo/sync/commands/server-change.server';
import { Clock, Effect } from 'effect';

/** Persists a profile's daily check-in in its authorized space. */
export const saveCheckinServer = serverChange(Contract.saveCheckin, {
  group: (input, { db, actor }) =>
    RepoCheckin.findDailyCheckin(db, actor.organizationId, input.id).pipe(
      Effect.map((existing) => Access.spaceGroup.of(existing ? existing.spaceId : input.spaceId)),
    ),
  run: (input, { db, actor }) =>
    Effect.gen(function* () {
      const existing = yield* RepoCheckin.findDailyCheckin(db, actor.organizationId, input.id);
      const now = new Date(yield* Clock.currentTimeMillis);
      const record = Crud.savedCheckin(existing ? RepoCheckin.toRecord(existing) : undefined, {
        ...input,
        at: now.toISOString(),
      });
      const stored = yield* RepoCheckin.upsertDailyCheckin(
        db,
        RepoCheckin.toRow(record, actor.organizationId),
      );
      return [RepoCheckin.toChange(stored)];
    }),
});

/** Persists a profile's weekly meal ballot vote in its authorized space. */
export const castMealVoteServer = serverChange(Contract.castMealVote, {
  group: (input, { db, actor }) =>
    RepoMealVote.findMealVote(db, actor.organizationId, input.id).pipe(
      Effect.map((existing) => Access.spaceGroup.of(existing ? existing.spaceId : input.spaceId)),
    ),
  run: (input, { db, actor }) =>
    Effect.gen(function* () {
      const existing = yield* RepoMealVote.findMealVote(db, actor.organizationId, input.id);
      const now = new Date(yield* Clock.currentTimeMillis);
      const record = Crud.castVote(existing ? RepoMealVote.toRecord(existing) : undefined, {
        ...input,
        at: now.toISOString(),
      });
      const stored = yield* RepoMealVote.upsertMealVote(
        db,
        RepoMealVote.toRow(record, actor.organizationId),
      );
      return [RepoMealVote.toChange(stored)];
    }),
});

/** Removes a weekly meal ballot vote and emits a sync tombstone. */
export const clearMealVoteServer = serverChange(PersonalContract.clearMealVote, {
  group: (input, { db, actor }) =>
    RepoMealVote.findMealVote(db, actor.organizationId, input.id).pipe(
      Effect.map((vote) => (vote ? Access.spaceGroup.of(vote.spaceId) : null)),
    ),
  run: (input, { db, actor, refuse }) =>
    Effect.gen(function* () {
      const vote = yield* RepoMealVote.findMealVote(db, actor.organizationId, input.id);
      if (!vote) {
        return yield* refuse('not-found', 'This meal vote does not exist.');
      }
      const removed = yield* RepoMealVote.deleteMealVote(db, vote);
      return [RepoMealVote.toDeleteChange(removed)];
    }),
});
