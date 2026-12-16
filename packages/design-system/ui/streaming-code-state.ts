import * as CopyState from '@repo/design-system/ui/copy-state';
import type { CodeLine, CodeTone } from '@repo/design-system/ui/streaming-code-options';
import { Effect, Schema, Stream } from 'effect';
import { Command, Subscription, UiSchema } from 'effect/ui';

export const DEFAULT_CODE_LINES: ReadonlyArray<CodeLine> = [
  [
    { t: 'export async function ', c: 'kw' },
    { t: 'churnBatch', c: 'fn' },
    { t: '() {', c: 'dim' },
  ],
  [
    { t: '  const ', c: 'kw' },
    { t: 'flavor = ' },
    { t: 'await ', c: 'kw' },
    { t: 'getFlavor', c: 'fn' },
    { t: '(', c: 'dim' },
    { t: '"pistachio"', c: 'str' },
    { t: ');', c: 'dim' },
  ],
  [
    { t: '  const ', c: 'kw' },
    { t: 'base = ' },
    { t: 'await ', c: 'kw' },
    { t: 'dairy.' },
    { t: 'fetch', c: 'fn' },
    { t: '({ flavor });', c: 'dim' },
  ],
  [
    { t: '  await ', c: 'kw' },
    { t: 'freezer.' },
    { t: 'store', c: 'fn' },
    { t: '(base, { temp: ', c: 'dim' },
    { t: '"-14C"', c: 'str' },
    { t: ' });', c: 'dim' },
  ],
  [{ t: '  return ', c: 'kw' }, { t: 'base.gallons;' }],
  [{ t: '}', c: 'dim' }],
];

export const rawOf = (lines: ReadonlyArray<CodeLine>) =>
  lines.map((line) => line.map((token) => token.t).join('')).join('\n');

export const StreamingCodeMessage = UiSchema.TaggedEnum({
  /** `from` is the count the timer was set at, so a stale tick is ignored. */
  Ticked: { from: Schema.Number },
  Replayed: {},
  PauseToggled: {},
  Stepped: {},
  CopyPressed: {},
  CopySucceeded: {},
  CopyFailed: {},
  CopyReset: { generation: Schema.Number },
});
export const StreamingCodeEvents = UiSchema.TaggedEnum({ Copied: {} });
export const StreamingCodeModel = Schema.Struct({
  count: Schema.Number,
  paused: Schema.Boolean,
  copied: Schema.Boolean,
  generation: Schema.Number,
});
export type StreamingCodeModelType = typeof StreamingCodeModel.Type;

export const StreamingCodeProps = Schema.Struct({
  filename: Schema.String,
  language: Schema.String,
  lines: Schema.Array(
    Schema.Array(Schema.Struct({ t: Schema.String, c: Schema.optional(Schema.String) })),
  ),
  raw: Schema.String,
  startMs: Schema.Number,
  lineMs: Schema.Number,
  holdMs: Schema.Number,
  loop: Schema.Boolean,
  autoplay: Schema.Boolean,
  reducedMotion: Schema.Boolean,
  writeText: Schema.optional(CopyState.ClipboardWriter),
  className: Schema.optional(Schema.String),
});
export type StreamingCodeProp = typeof StreamingCodeProps.Type;

export const initialCodeModel = (props: StreamingCodeProp): StreamingCodeModelType => ({
  count: 0,
  paused: !props.autoplay,
  copied: false,
  generation: 0,
});

/** Lines on screen: all of them when motion is reduced. */
export const visibleLines = (model: StreamingCodeModelType, props: StreamingCodeProp) =>
  props.reducedMotion ? props.lines.length : Math.min(model.count, props.lines.length);

export const codeStatus = (model: StreamingCodeModelType, props: StreamingCodeProp) => {
  const done = visibleLines(model, props) >= props.lines.length;
  if (done) {
    return 'Complete';
  }
  return model.paused ? 'Paused' : 'Streaming';
};

const NO_RESTART = (model: StreamingCodeModelType, props: StreamingCodeProp) =>
  model.count >= props.lines.length && !props.loop;

/** One timer per count: the first line after `startMs`, each next after `lineMs`, a restart after `holdMs`. */
export const codeSubscriptions = (model: StreamingCodeModelType, props: StreamingCodeProp) => {
  const total = props.lines.length;
  const idle = props.reducedMotion || model.paused || NO_RESTART(model, props);
  let delay = props.lineMs;
  if (model.count === 0) {
    delay = props.startMs;
  } else if (model.count >= total) {
    delay = props.holdMs;
  }
  return [
    !idle &&
      Subscription.make('streaming-code-tick', model.count, (from) =>
        Stream.fromEffect(Effect.sleep(delay)).pipe(
          Stream.as(StreamingCodeMessage.Ticked({ from })),
        ),
      ),
    model.copied &&
      Subscription.make('streaming-code-copy-reset', model.generation, (generation) =>
        Stream.fromEffect(Effect.sleep(1500)).pipe(
          Stream.as(StreamingCodeMessage.CopyReset({ generation })),
        ),
      ),
  ];
};

export const nextCount = (count: number, total: number) => (count >= total ? 0 : count + 1);

export const writeCode = Command.make(
  'StreamingCodeWrite',
  { args: { value: Schema.String, writeText: Schema.optional(CopyState.ClipboardWriter) } },
  ({ value, writeText }) =>
    CopyState.DeviceClipboard.pipe(
      Effect.flatMap((platform) => Effect.tryPromise(() => (writeText ?? platform)(value))),
      Effect.match({
        onFailure: () => StreamingCodeMessage.CopyFailed(),
        onSuccess: () => StreamingCodeMessage.CopySucceeded(),
      }),
    ),
);

export const toneOf = (c: string | undefined): CodeTone =>
  c === 'kw' || c === 'str' || c === 'num' || c === 'dim' ? c : 'fn';

/** What a control press changes. The same on web and native. */
export const codeReduce = (
  model: StreamingCodeModelType,
  props: StreamingCodeProp,
  message: 'Replayed' | 'PauseToggled' | 'Stepped',
): StreamingCodeModelType => {
  const total = props.lines.length;
  if (message === 'Replayed') {
    return { ...model, count: 0, paused: false };
  }
  if (message === 'PauseToggled') {
    return { ...model, paused: !model.paused };
  }
  return { ...model, paused: true, count: nextCount(model.count, total) };
};
