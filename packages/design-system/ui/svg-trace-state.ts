import { Clock, Effect, Schema, Stream } from 'effect';
import { Subscription, UiSchema } from 'effect/ui';

/** Native draws a trace by stepping it: one frame about every 50 ms, while the trace has work left. */
export const TRACE_TICK_MS = 50;

export const TraceMessage = UiSchema.TaggedEnum({
  Ticked: { from: Schema.Number, elapsed: Schema.Number },
});
export const TraceModel = Schema.Struct({ ticks: Schema.Number, elapsedMs: Schema.Number });

export const traceInit = () => ({ ticks: 0, elapsedMs: 0 });

/** The next model: a stale tick (from an earlier frame) changes nothing. */
export const traceTicked = (
  model: { readonly ticks: number; readonly elapsedMs: number },
  tick: { readonly from: number; readonly elapsed: number },
) =>
  tick.from === model.ticks
    ? { ticks: tick.from + 1, elapsedMs: model.elapsedMs + tick.elapsed }
    : model;

/** One tick per frame, measured on the clock so a slow frame does not slow the trace. It restarts at each tick. */
export const traceSubscriptions = (model: { readonly ticks: number }, running: boolean) =>
  running
    ? [
        Subscription.make('svg-trace', [model.ticks], ([from]) =>
          Stream.fromEffect(
            Effect.gen(function* () {
              const start = yield* Clock.currentTimeMillis;
              yield* Effect.sleep(TRACE_TICK_MS);
              const end = yield* Clock.currentTimeMillis;
              return TraceMessage.Ticked({ from, elapsed: end - start });
            }),
          ),
        ),
      ]
    : [];
