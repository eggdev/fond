import * as Decoders from '@features/fond/model/quick-actions-decoders';
import * as Types from '@features/fond/model/quick-actions-types';
import { Effect, Schema } from 'effect';
import { Command } from 'effect/ui';

/** Sends a Fond coach conversation turn via POST /api/fond/agent/chat. */
export class SendAgentChat extends Command.Service<SendAgentChat>()('fond/SendAgentChat', {
  args: {
    spaceId: Schema.String,
    profileId: Schema.String,
    date: Schema.String,
    messages: Schema.Array(
      Schema.Struct({
        role: Schema.Literals(['user', 'assistant']),
        content: Schema.String,
      }),
    ),
    imageBase64: Schema.NullOr(Schema.String),
    mimeType: Schema.NullOr(Schema.String),
  },
  success: Types.QuickActionsMessage,
  mode: 'queue',
}) {
  static readonly layer = this.toLayer(
    Effect.succeed(({ spaceId, profileId, date, messages, imageBase64, mimeType }) =>
      Decoders.authorizedJsonPost('/api/fond/agent/chat', {
        spaceId,
        profileId,
        date,
        messages,
        ...Decoders.buildOptionalPhotoFields(imageBase64, mimeType),
      }).pipe(Effect.map(Decoders.toAgentChatMessage)),
    ),
  );
}
