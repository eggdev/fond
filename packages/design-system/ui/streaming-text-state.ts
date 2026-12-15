import * as CopyState from '@repo/design-system/ui/copy-state';
import type { StreamingSource } from '@repo/design-system/ui/streaming-text-options';
import { Effect, Schema, Stream } from 'effect';
import { Command, Subscription, UiSchema } from 'effect/ui';

export const DEFAULT_TEXT =
  'Pistachio is your **fastest-growing** flavor: sales are up 23% this month and margins beat `vanilla` by 8 points. Stone-fruit flavors are trending in the same range.';
export const DEFAULT_FOLLOW_UPS = [
  'Which flavors sell best in winter',
  'Compare gelato and soft serve margins',
];
export const DEFAULT_SOURCES: ReadonlyArray<StreamingSource> = [
  { name: 'Scoop Data', host: 'scoopdata.io' },
  { name: 'Trends Index', host: 'trends.google.com' },
  { name: 'Market Basket', host: 'marketbasket.io' },
];

export type WordKind = 'plain' | 'bold' | 'code';
export type Word = { readonly text: string; readonly kind: WordKind };

const MARKS = /(\*\*[^*]+\*\*|`[^`]+`)/u;
/** Splits `**bold**` and `` `code` `` into words that each carry their formatting. */
export const parseWords = (text: string): ReadonlyArray<Word> =>
  text.split(MARKS).flatMap((part): ReadonlyArray<Word> => {
    let kind: WordKind = 'plain';
    let body = part;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      kind = 'bold';
      body = part.slice(2, -2);
    } else if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      kind = 'code';
      body = part.slice(1, -1);
    }
    return body
      .split(' ')
      .filter((word) => word !== '')
      .map((word) => ({ text: word, kind }));
  });

/** The plain answer `Copy` writes: the words without their markup. */
export const plainText = (words: ReadonlyArray<Word>) => words.map((word) => word.text).join(' ');

export const StreamingTextMessage = UiSchema.TaggedEnum({
  Ticked: { from: Schema.Number },
  Replayed: {},
  PauseToggled: {},
  Stepped: {},
  SourcesToggled: {},
  FollowedUp: { item: Schema.String },
  CopyPressed: {},
  CopySucceeded: {},
  CopyFailed: {},
  CopyReset: { generation: Schema.Number },
});
export const StreamingTextEvents = UiSchema.TaggedEnum({
  FollowUp: { item: Schema.String },
  Copied: {},
});
export const StreamingTextModel = Schema.Struct({
  count: Schema.Number,
  paused: Schema.Boolean,
  sourcesOpen: Schema.Boolean,
  copied: Schema.Boolean,
  generation: Schema.Number,
});
export type StreamingTextModelType = typeof StreamingTextModel.Type;

export const StreamingTextProps = Schema.Struct({
  text: Schema.String,
  sources: Schema.Array(
    Schema.Struct({
      name: Schema.String,
      host: Schema.String,
      href: Schema.optional(Schema.String),
    }),
  ),
  totalSources: Schema.Number,
  followUps: Schema.Array(Schema.String),
  citeAfterWord: Schema.Number,
  wordMs: Schema.Number,
  holdMs: Schema.Number,
  loop: Schema.Boolean,
  autoplay: Schema.Boolean,
  reducedMotion: Schema.Boolean,
  writeText: Schema.optional(CopyState.ClipboardWriter),
  className: Schema.optional(Schema.String),
});
export type StreamingTextProp = typeof StreamingTextProps.Type;

export const initialTextModel = (props: StreamingTextProp): StreamingTextModelType => ({
  count: 0,
  paused: !props.autoplay,
  sourcesOpen: false,
  copied: false,
  generation: 0,
});

export const wordsOf = (props: StreamingTextProp) => parseWords(props.text);

/** Words on screen: all of them when motion is reduced. */
export const visibleWords = (model: StreamingTextModelType, props: StreamingTextProp) => {
  const total = wordsOf(props).length;
  return props.reducedMotion ? total : Math.min(model.count, total);
};

/** The citation, actions, sources and follow-ups wait for the last word. */
export const textDone = (model: StreamingTextModelType, props: StreamingTextProp) =>
  visibleWords(model, props) >= wordsOf(props).length;

export const textStatus = (model: StreamingTextModelType, props: StreamingTextProp) => {
  if (textDone(model, props)) {
    return 'Complete';
  }
  return model.paused ? 'Paused' : 'Streaming';
};

export const nextWordCount = (count: number, total: number) => (count >= total ? 0 : count + 1);

/** One timer per count: a word every `wordMs`, a restart after `holdMs` once every word is in. */
export const textSubscriptions = (model: StreamingTextModelType, props: StreamingTextProp) => {
  const total = wordsOf(props).length;
  const finished = model.count >= total;
  const idle = props.reducedMotion || model.paused || (finished && !props.loop);
  return [
    !idle &&
      Subscription.make('streaming-text-tick', model.count, (from) =>
        Stream.fromEffect(Effect.sleep(finished ? props.holdMs : props.wordMs)).pipe(
          Stream.as(StreamingTextMessage.Ticked({ from })),
        ),
      ),
    model.copied &&
      Subscription.make('streaming-text-copy-reset', model.generation, (generation) =>
        Stream.fromEffect(Effect.sleep(1500)).pipe(
          Stream.as(StreamingTextMessage.CopyReset({ generation })),
        ),
      ),
  ];
};

export const writeText = Command.make(
  'StreamingTextWrite',
  { args: { value: Schema.String, writeText: Schema.optional(CopyState.ClipboardWriter) } },
  ({ value, writeText: write }) =>
    CopyState.DeviceClipboard.pipe(
      Effect.flatMap((platform) => Effect.tryPromise(() => (write ?? platform)(value))),
      Effect.match({
        onFailure: () => StreamingTextMessage.CopyFailed(),
        onSuccess: () => StreamingTextMessage.CopySucceeded(),
      }),
    ),
);

/** What a control press changes. The same on web and native. */
export const textReduce = (
  model: StreamingTextModelType,
  props: StreamingTextProp,
  message: 'Replayed' | 'PauseToggled' | 'Stepped',
): StreamingTextModelType => {
  if (message === 'Replayed') {
    return { ...model, count: 0, paused: false, sourcesOpen: false };
  }
  if (message === 'PauseToggled') {
    return { ...model, paused: !model.paused };
  }
  return { ...model, paused: true, count: nextWordCount(model.count, wordsOf(props).length) };
};

export const sourceLabel = (count: number) => `${count} ${count === 1 ? 'source' : 'sources'}`;
