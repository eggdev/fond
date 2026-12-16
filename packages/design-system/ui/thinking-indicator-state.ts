import { Effect, Schema, Stream } from 'effect';
import { Subscription, UiSchema } from 'effect/ui';

export const defaultWords: ReadonlyArray<string> = [
  'Thinking',
  'Planning',
  'Refining',
  'Generating',
];
export const defaultIntervalMs = 4000;
export const indicatorCirclePath =
  'M 12 8 C 14.21 8 16 9.79 16 12 C 16 14.21 14.21 16 12 16 C 9.79 16 8 14.21 8 12 C 8 9.79 9.79 8 12 8 Z';

export const IndicatorMessage = UiSchema.TaggedEnum({ Ticked: { from: Schema.Number } });
export const IndicatorModel = Schema.Struct({ ticks: Schema.Number });

/** The word shown after `ticks` changes; it wraps around the list. */
export const wordAt = (words: ReadonlyArray<string>, ticks: number) =>
  words[ticks % words.length] ?? '';

/** The widest word in the list, used to keep the rotating label from shifting width. */
export const widestWord = (words: ReadonlyArray<string>) => {
  let widest = '';
  for (const word of words) {
    if (word.length > widest.length) {
      widest = word;
    }
  }
  return widest;
};

/** One tick per interval; it restarts each time `ticks` changes, like the source's `setInterval`. */
export const indicatorSubscriptions = (
  model: { readonly ticks: number },
  props: { readonly intervalMs: number; readonly words: ReadonlyArray<string> },
) => {
  if (props.words.length <= 1) {
    return [];
  }
  return [
    Subscription.make(
      'thinking-indicator',
      [model.ticks, props.intervalMs, props.words.length],
      ([from, ms]) =>
        Stream.fromEffect(Effect.sleep(ms)).pipe(Stream.as(IndicatorMessage.Ticked({ from }))),
    ),
  ];
};
