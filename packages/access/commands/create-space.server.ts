import * as Access from '@repo/access/contract/access';
import * as Membership from '@repo/access/repo/membership';
import * as Space from '@repo/access/repo/space';
import { serverChange } from '@repo/sync/commands/server-change.server';
import { Clock, Effect } from 'effect';

/** Writes the space for the actor's organization, and makes the actor its first member. */
export const createSpaceServer = serverChange(Access.createSpace, {
  run: (input, { db, actor, refuse }) =>
    Effect.gen(function* () {
      const name = input.name.trim();
      if (!name) {
        return yield* refuse('name-missing', 'A space needs a name.');
      }
      const existing = yield* Space.findSpace(db, actor.organizationId, input.id);
      if (existing) {
        return [Space.spaceChange(existing)];
      }
      const now = new Date(yield* Clock.currentTimeMillis);
      const space = yield* Space.insertSpace(db, {
        id: input.id,
        organizationId: actor.organizationId,
        name,
        createdAt: now,
        updatedAt: now,
      });
      const member = yield* Membership.insertMembership(db, {
        organizationId: actor.organizationId,
        spaceId: space.id,
        userId: actor.userId,
        joinedAt: now,
      });
      return [Space.spaceChange(space), Membership.joinedChange(member)];
    }),
});
