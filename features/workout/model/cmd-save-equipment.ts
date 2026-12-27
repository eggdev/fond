import * as Helpers from '@features/workout/model/workout-helpers';
import * as Queries from '@features/workout/model/workout-queries';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import * as Contract from '@repo/workout/contract/workout';
import type { Layer } from 'effect';
import { Effect, Schema } from 'effect';
import { Command } from 'effect/ui';

export function resolveCustomGearSubmission(input: {
  readonly name: string;
  readonly style: string;
  readonly weightsInput: string;
  readonly note: string;
}):
  | { readonly ok: false; readonly message: string }
  | {
      readonly ok: true;
      readonly item: string;
      readonly weightsJson: string;
      readonly note: string;
    } {
  const item = Helpers.slugifyGearName(input.name);
  if (item.length === 0) {
    return { ok: false, message: 'Enter a gear name first.' };
  }
  const weights = Helpers.parseWeightListInput(input.weightsInput);
  return {
    ok: true,
    item,
    weightsJson: JSON.stringify(weights),
    note: Helpers.formatGearNote(input.style, input.note),
  };
}

export class SaveEquipmentCommand extends Command.Service<SaveEquipmentCommand>()(
  'workout/SaveEquipmentCommand',
  {
    args: {
      item: Schema.String,
      count: Schema.Int,
      weightsJson: Schema.String,
      note: Schema.String,
    },
    success: Schema.Boolean,
    mode: 'queue',
  },
) {
  static readonly layer: Layer.Layer<SaveEquipmentCommand, never, ClientSync> = this.toLayer(
    Effect.map(
      Client.ClientSync,
      (pool) => (args) =>
        Effect.sync(() => {
          const snapshot = Queries.readPoolSnapshot(pool);
          const existing = snapshot.equipment.find((row) => row.item === args.item);
          pool.run(Contract.saveEquipment, {
            id: existing?.id ?? `equip-${snapshot.spaceId}-${args.item}`,
            spaceId: snapshot.spaceId,
            item: args.item,
            count: Math.max(0, args.count),
            weightsJson: args.weightsJson,
            note: args.note,
          });
          return true;
        }),
    ),
  );
}
