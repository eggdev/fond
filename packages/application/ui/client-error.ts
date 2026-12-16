import { Data } from 'effect';

/** Invalid host configuration fails before storage acquisition. */
export class ClientConfigurationError extends Data.TaggedError('ClientConfigurationError')<{
  readonly cause: unknown;
}> {
  override get message() {
    return this.cause instanceof Error ? this.cause.message : String(this.cause);
  }
}
