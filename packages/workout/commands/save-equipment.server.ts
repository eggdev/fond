import * as Access from '@repo/access/contract/access';
import { serverChange } from '@repo/sync/commands/server-change.server';
import * as Contract from '@repo/workout/contract/workout';
import * as EquipmentRepo from '@repo/workout/repo/household-equipment';
import { Clock, Effect } from 'effect';

export const saveEquipmentServer = serverChange(Contract.saveEquipment, {
  group: (input) => Effect.succeed(Access.spaceGroup.of(input.spaceId)),
  run: (input, { db, actor, refuse }) =>
    Effect.gen(function* () {
      if (input.count < 0) {
        return yield* refuse('invalid-count', 'Equipment count cannot be negative.');
      }
      const now = new Date(yield* Clock.currentTimeMillis);
      const saved = yield* EquipmentRepo.upsertEquipment(db, {
        id: input.id,
        organizationId: actor.organizationId,
        spaceId: input.spaceId,
        item: input.item.trim(),
        count: input.count,
        weightsJson: input.weightsJson,
        note: input.note,
        updatedAt: now,
      });
      return [EquipmentRepo.toChange(saved)];
    }),
});
