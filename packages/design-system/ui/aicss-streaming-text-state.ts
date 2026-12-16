import { Effect, Schema, Stream } from 'effect';
import { Subscription, UiSchema } from 'effect/ui';

/** The source reveals two characters per tick. */
export const revealStep = 2;
export const defaultIntervalMs = 9;

export const StreamingMessage = UiSchema.TaggedEnum({ Revealed: { from: Schema.Number } });
export const StreamingModel = Schema.Struct({ shown: Schema.Number });

/** One tick per reveal: it restarts each time `shown` changes and stops once the text is complete. */
export const streamingSubscriptions = (
  model: { readonly shown: number },
  props: { readonly text: string; readonly intervalMs: number },
) => [
  model.shown < props.text.length &&
    Subscription.make('aicss-streaming-text', [model.shown, props.intervalMs], ([from, ms]) =>
      Stream.fromEffect(Effect.sleep(ms)).pipe(Stream.as(StreamingMessage.Revealed({ from }))),
    ),
];

export const revealedText = (text: string, shown: number) => text.slice(0, shown);
export const isStreaming = (text: string, shown: number) => shown < text.length;
