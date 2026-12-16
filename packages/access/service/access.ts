import * as ContractAccess from '@repo/access/contract/access';
import * as Membership from '@repo/access/repo/membership';
import type { Actor } from '@repo/identity/types/actor';
import * as EngineGroups from '@repo/sync/contract/engine-groups';
import { Database } from '@repo/sync/service/database';
import type { SqlDatabase } from '@repo/sync/service/database';
import { SyncGroups } from '@repo/sync/service/sync-groups';
import type { Granted } from '@repo/sync/service/sync-groups';
import { Context, Effect, Layer } from 'effect';

/**
 * Who may see what. `groupsFor` names the sync groups an actor may load:
 * the organization and the user's own group load at once, and each space of
 * the actor loads when a gate asks for it. `canUseGroup` is the write check
 * that the sync engine runs for each server change, in its transaction.
 */
export class Access extends Context.Service<
  Access,
  {
    readonly groupsFor: (actor: Actor) => Effect.Effect<Granted, unknown>;
    readonly canUseGroup: (
      db: SqlDatabase,
      actor: Actor,
      group: string,
    ) => Effect.Effect<boolean, unknown>;
  }
>()('access/Access') {}

function canUseSpace(db: SqlDatabase, actor: Actor, spaceId: string) {
  return spaceId === ContractAccess.generalSpaceId
    ? Effect.succeed(true)
    : Effect.map(
        Membership.findMembership(db, actor.organizationId, spaceId, actor.userId),
        Boolean,
      );
}

// Fail closed on unknown group kinds so every new sync group requires an explicit access rule here.
function canUseGroup(db: SqlDatabase, actor: Actor, group: string) {
  if (
    group === EngineGroups.organizationGroup.of(actor.organizationId) ||
    group === EngineGroups.userGroup.of(actor.userId)
  ) {
    return Effect.succeed(true);
  }

  const spaceId = ContractAccess.spaceGroup.idOf(group);

  return spaceId === undefined ? Effect.succeed(false) : canUseSpace(db, actor, spaceId);
}

const AccessLive = Layer.effect(Access)(
  Effect.gen(function* () {
    const db = yield* Database;

    return {
      groupsFor: (actor) =>
        Effect.map(Membership.spacesOf(db, actor.organizationId, actor.userId), (spaceIds) => ({
          eager: [
            EngineGroups.organizationGroup.of(actor.organizationId),
            EngineGroups.userGroup.of(actor.userId),
          ],
          lazy: [ContractAccess.generalSpaceId, ...spaceIds].map(ContractAccess.spaceGroup.of),
        })),
      canUseGroup,
    };
  }),
);

export const SyncGroupsFromAccess = Layer.provideMerge(
  Layer.effect(SyncGroups)(
    Effect.map(Access, (access) => ({
      groupsFor: access.groupsFor,
      canUse: access.canUseGroup,
    })),
  ),
  AccessLive,
);
