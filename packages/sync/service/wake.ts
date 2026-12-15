import type { SqlDatabase } from '@repo/sync/service/database';
import { Context, Schema } from 'effect';
import type { Effect, Stream } from 'effect';

/**
 * A signal from one server instance to sibling instances. `commit` names an
 * organization whose log has a new event. `end` names a user whose session
 * ended. `listening` announces that a listener reconnected and readers should
 * catch up.
 */
export const WakeSignal = Schema.Union([
  Schema.Struct({ kind: Schema.Literal('commit'), organizationId: Schema.String }),
  Schema.Struct({ kind: Schema.Literal('end'), userId: Schema.String }),
  Schema.Struct({ kind: Schema.Literal('listening') }),
]);
export type WakeSignal = typeof WakeSignal.Type;

/**
 * The wake between server instances over one database. It carries no delta:
 * a reader that hears `commit` reads the new events from the log itself, so
 * order always comes from the log. An instance never hears its own signals.
 */
export class Wake extends Context.Service<
  Wake,
  {
    /** Tells each other instance now. */
    readonly send: (signal: WakeSignal) => Effect.Effect<void, unknown>;
    /**
     * Tells each other instance when `tx`'s active transaction commits, using
     * Effect SQL's `afterCommit`. Discarded automatically if the transaction
     * rolls back.
     */
    readonly sendOnCommit: (tx: SqlDatabase, signal: WakeSignal) => Effect.Effect<void, unknown>;
    /** Each signal from another instance, from the time the stream starts. */
    readonly signals: Stream.Stream<WakeSignal>;
  }
>()('sync/Wake') {}
