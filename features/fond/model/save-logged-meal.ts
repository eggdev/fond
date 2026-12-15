import * as Types from '@features/fond/model/quick-actions-types';
import * as Contract from '@repo/fond/contract/fond';
import * as Client from '@repo/sync/ui/client';
import { Effect, Schema } from 'effect';
import { Command } from 'effect/ui';

/** Commits a logged meal immediately through ClientSync (`Contract.logMeal`). */
export class SaveLoggedMeal extends Command.Service<SaveLoggedMeal>()('fond/SaveLoggedMeal', {
  args: {
    spaceId: Schema.String,
    profileId: Schema.String,
    date: Schema.String,
    mealSlot: Types.MealSlotSchema,
    title: Schema.String,
    notes: Schema.String,
    kcal: Schema.Number,
    proteinG: Schema.Number,
    carbsG: Schema.Number,
    fatG: Schema.Number,
    source: Types.MealLogSourceSchema,
  },
  success: Types.QuickActionsMessage,
  mode: 'queue',
}) {
  static readonly layer = this.toLayer(
    Effect.map(
      Client.ClientSync,
      (pool) => (input) =>
        Client.runCommand(Contract.logMeal, {
          spaceId: input.spaceId,
          profileId: input.profileId,
          date: input.date,
          mealSlot: input.mealSlot,
          title: input.title,
          notes: input.notes,
          kcal: Math.max(0, Math.round(input.kcal)),
          proteinG: Math.max(0, Math.round(input.proteinG)),
          carbsG: Math.max(0, Math.round(input.carbsG)),
          fatG: Math.max(0, Math.round(input.fatG)),
          source: input.source,
        }).pipe(
          Effect.provideService(Client.ClientSync, pool),
          Effect.as(
            Types.QuickActionsMessage.MealSaveFinished({
              ok: true,
              title: input.title,
              error: null,
            }),
          ),
        ),
    ),
  );
}
