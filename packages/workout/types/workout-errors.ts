import { Schema } from 'effect';

export class LibraryLoadError extends Schema.TaggedError<LibraryLoadError>()('LibraryLoadError', {
  path: Schema.String,
  message: Schema.String,
}) {}
