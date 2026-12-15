import * as Decoders from '@features/fond/model/quick-actions-decoders';
import * as Types from '@features/fond/model/quick-actions-types';
import { Effect, Schema } from 'effect';
import { Command } from 'effect/ui';

/** Extracts grocery items from a receipt or haul photo via POST /api/fond/photo/receipt. */
export class ParseReceiptPhoto extends Command.Service<ParseReceiptPhoto>()(
  'fond/ParseReceiptPhoto',
  {
    args: {
      spaceId: Schema.String,
      addedBy: Schema.String,
      note: Schema.String,
      imageBase64: Schema.NullOr(Schema.String),
      mimeType: Schema.NullOr(Schema.String),
      autoSave: Schema.Boolean,
    },
    success: Types.QuickActionsMessage,
    mode: 'switch',
  },
) {
  static readonly layer = this.toLayer(
    Effect.succeed(({ spaceId, addedBy, note, imageBase64, mimeType, autoSave }) =>
      Decoders.authorizedJsonPost('/api/fond/photo/receipt', {
        spaceId,
        addedBy,
        ...(note.trim().length > 0 ? { note: note.trim() } : {}),
        ...Decoders.buildOptionalPhotoFields(imageBase64, mimeType),
        autoSave,
      }).pipe(Effect.map(Decoders.toReceiptParseMessage)),
    ),
  );
}
