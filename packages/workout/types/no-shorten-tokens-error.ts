import { Schema } from 'effect';

export class NoShortenTokensError extends Schema.TaggedError<NoShortenTokensError>()(
  'NoShortenTokensError',
  {
    memberId: Schema.String,
    availableTokens: Schema.Int,
    message: Schema.String,
  },
) {}
