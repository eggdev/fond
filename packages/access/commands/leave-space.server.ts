import * as Access from '@repo/access/contract/access';
import * as Membership from '@repo/access/repo/membership';
import { serverChange } from '@repo/sync/commands/server-change.server';
import { Effect } from 'effect';

/** Ends the actor's membership of a space. The general space cannot be left. */
export const leaveSpaceServer = serverChange(Access.leaveSpace, {
  run: (input, { db, actor, refuse }) =>
    Effect.gen(function* () {
      if (input.spaceId === Access.generalSpaceId) {
        return yield* refuse('general-space', 'No one can leave the general space.');
      }
      const member = yield* Membership.findMembership(
        db,
        actor.organizationId,
        input.spaceId,
        actor.userId,
      );
      if (!member) {
        return yield* refuse('not-a-member', 'You are not a member of this space.');
      }
      yield* Membership.deleteMembership(db, member);
      return [Membership.leftChange(member)];
    }),
});
