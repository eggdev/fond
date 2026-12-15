import * as Decoders from '@features/fond/model/quick-actions-decoders';
import * as Types from '@features/fond/model/quick-actions-types';
import { Effect, Schema } from 'effect';
import { Command } from 'effect/ui';

/** Estimates calories and macros from a meal photo or note via POST /api/fond/photo/meal. */
export class ParseMealPhoto extends Command.Service<ParseMealPhoto>()('fond/ParseMealPhoto', {
  args: {
    spaceId: Schema.String,
    profileId: Schema.String,
    date: Schema.String,
    mealSlot: Types.MealSlotSchema,
    note: Schema.String,
    imageBase64: Schema.NullOr(Schema.String),
    mimeType: Schema.NullOr(Schema.String),
    autoSave: Schema.Boolean,
  },
  success: Types.QuickActionsMessage,
  mode: 'switch',
}) {
  static readonly layer = this.toLayer(
    Effect.succeed(
      ({ spaceId, profileId, date, mealSlot, note, imageBase64, mimeType, autoSave }) =>
        Decoders.authorizedJsonPost('/api/fond/photo/meal', {
          spaceId,
          profileId,
          date,
          mealSlot,
          ...(note.trim().length > 0 ? { note: note.trim() } : {}),
          ...Decoders.buildOptionalPhotoFields(imageBase64, mimeType),
          autoSave,
        }).pipe(Effect.map(Decoders.toMealParseMessage)),
    ),
  );
}
