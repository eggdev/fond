import type {
  IxStreamingTextStatus,
  IxStreamingToken,
} from '@repo/design-system/ui/ix-streaming-text-options';
import { Effect, Schema, Stream } from 'effect';
import { Subscription, UiSchema } from 'effect/ui';

export const CHARS_PER_TOKEN = 4;
const STEP_MS = 32;

export function ixStreamingTokens(text: string): ReadonlyArray<IxStreamingToken> {
  const tokens: { word: string; gap: string }[] = [];
  for (const part of text.split(/(\s+)/u)) {
    if (!part) {
      continue;
    }
    if (part.trim() === '') {
      const last = tokens.at(-1);
      if (last) {
        last.gap += part;
      } else {
        tokens.push({ word: '', gap: part });
      }
      continue;
    }
    tokens.push({ word: part, gap: '' });
  }
  return tokens;
}

const StreamStatus = Schema.Literals(['idle', 'streaming', 'paused', 'done']);

export const ixStreamingMessage = UiSchema.TaggedEnum({
  Advance: { by: Schema.Number },
  Start: {},
  Pause: {},
  Skip: {},
  Reset: {},
  Replay: {},
});

export const ixStreamingEvents = UiSchema.TaggedEnum({
  Done: {},
});

export const ixStreamingSpec = {
  name: 'IxStreamingText',
  props: Schema.Struct({
    text: Schema.String,
    tokensPerSecond: Schema.Number,
    autoStart: Schema.Boolean,
    showSkip: Schema.Boolean,
    label: Schema.String,
    reducedMotion: Schema.Boolean,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    index: Schema.Number,
    status: StreamStatus,
  }),
  message: ixStreamingMessage,
  events: ixStreamingEvents,
} as const;

export type IxStreamingProps = typeof ixStreamingSpec.props.Type;
export type IxStreamingModel = typeof ixStreamingSpec.model.Type;

export function ixStreamingInitial(props: IxStreamingProps): IxStreamingModel {
  if (props.reducedMotion || props.text.length === 0) {
    return { index: props.text.length, status: 'done' };
  }
  return { index: 0, status: props.autoStart ? 'streaming' : 'idle' };
}

export function ixStreamingStepChars(tokensPerSecond: number): number {
  const charsPerSec = Math.max(1, tokensPerSecond * CHARS_PER_TOKEN);
  return Math.max(1, Math.round((charsPerSec * STEP_MS) / 1000));
}

export function ixStreamingDerived(model: IxStreamingModel, props: IxStreamingProps) {
  const index = props.reducedMotion ? props.text.length : Math.min(model.index, props.text.length);
  const status: IxStreamingTextStatus = props.reducedMotion ? 'done' : model.status;
  return {
    index,
    status,
    done: status === 'done',
    visible: props.text.slice(0, index),
  };
}

export function ixStreamingSubscriptions(model: IxStreamingModel, props: IxStreamingProps) {
  const active = !props.reducedMotion && model.status === 'streaming';
  const by = ixStreamingStepChars(props.tokensPerSecond);
  return [
    active &&
      Subscription.make('ix-streaming-tick', model.index, () =>
        Stream.fromEffect(Effect.sleep(STEP_MS)).pipe(
          Stream.as(ixStreamingMessage.Advance({ by })),
        ),
      ),
  ];
}
