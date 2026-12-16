import { Effect, Schema, Stream } from 'effect';
import { Subscription, UiSchema } from 'effect/ui';

/** The word slides 8 px and fades over 0.3 s on its way out and on its way in. */
export const FLIP_MOVE_MS = 300;
/** The pause that places the next word above its slot before it slides down into it. */
export const FLIP_STAGE_MS = 50;
export const FLIP_OFFSET = 8;
export const FLIP_DEFAULT_INTERVAL_MS = 2000;

export const FlipPhase = Schema.Literals(['resting', 'leaving', 'staged']);
export type FlipPhaseType = typeof FlipPhase.Type;

export const FlipMessage = UiSchema.TaggedEnum({
  Elapsed: { index: Schema.Number, phase: FlipPhase },
});

export const FlipModel = Schema.Struct({ index: Schema.Number, phase: FlipPhase });
export type FlipModelType = typeof FlipModel.Type;

export const flipProps = Schema.Struct({
  prefix: Schema.String,
  words: Schema.Array(Schema.String),
  interval: Schema.Number,
  reducedMotion: Schema.Boolean,
  className: Schema.optional(Schema.String),
  wordClassName: Schema.optional(Schema.String),
});

export const flipInitial = (): FlipModelType => ({ index: 0, phase: 'resting' });

/** The word swaps only when there is more than one and motion is allowed. */
export const flipActive = (props: {
  readonly words: ReadonlyArray<string>;
  readonly reducedMotion: boolean;
}) => props.words.length > 1 && !props.reducedMotion;

/** How long the model stays in `phase`, so that one swap follows the last by `interval`. */
export const flipDuration = (phase: FlipPhaseType, interval: number) => {
  if (phase === 'leaving') {
    return FLIP_MOVE_MS;
  }
  return phase === 'staged' ? FLIP_STAGE_MS : Math.max(0, interval - FLIP_MOVE_MS - FLIP_STAGE_MS);
};

/** resting, then leaving, then the next word staged above its slot, then resting again. */
export const flipAdvance = (
  model: FlipModelType,
  count: number,
  message: { readonly index: number; readonly phase: FlipPhaseType },
): FlipModelType => {
  if (message.index !== model.index || message.phase !== model.phase) {
    return model;
  }
  if (model.phase === 'resting') {
    return { index: model.index, phase: 'leaving' };
  }
  if (model.phase === 'leaving') {
    return { index: (model.index + 1) % Math.max(1, count), phase: 'staged' };
  }
  return { index: model.index, phase: 'resting' };
};

export const flipWord = (words: ReadonlyArray<string>, index: number) => words[index] ?? '';
export const flipSentence = (prefix: string, words: ReadonlyArray<string>) =>
  `${prefix} ${words.join(', ')}`;

export const flipSubscriptions = (
  model: FlipModelType,
  props: {
    readonly words: ReadonlyArray<string>;
    readonly interval: number;
    readonly reducedMotion: boolean;
  },
) => [
  flipActive(props) &&
    Subscription.make(
      'text-flip-phase',
      [model.index, model.phase, props.interval] as const,
      ([index, phase, interval]) =>
        Stream.fromEffect(Effect.sleep(flipDuration(phase, interval))).pipe(
          Stream.as(FlipMessage.Elapsed({ index, phase })),
        ),
    ),
];
