import { Effect, Schema, Stream } from 'effect';
import { Subscription, UiSchema } from 'effect/ui';

/** One character locks in every 30 ms, so a 13-character code settles in about 0.4 s. */
export const SCRAMBLE_STEP_MS = 30;
const SYMBOLS = '!@#$%^&*()_+-=[]{};:<>,.?/|~`';
/** An alphabet without look-alikes: no 0, O, 1 or I. */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Noise in [0, 1) from a position and a step alone, so the view stays a pure function of the model. */
const noise = (index: number, step: number) => {
  const x = Math.sin(index * 12.9898 + step * 78.233) * 43_758.5453;
  return x - Math.floor(x);
};

/** The step at which every character of `text` is locked. */
export const settleStep = (text: string) => [...text].length + 1;

/** What the display shows at `step`: the first `step` characters are real, the rest are noise. */
export const scrambleFrame = (text: string, step: number) =>
  [...text]
    .map((char, index) =>
      index < step ? char : SYMBOLS.charAt(Math.floor(noise(index, step) * SYMBOLS.length)),
    )
    .join('');

/** An 8-4 invite code, for something to scramble to. */
export const randomCode = (random: () => number = Math.random) => {
  const pick = (length: number) =>
    globalThis.Array.from({ length }, () =>
      ALPHABET.charAt(Math.floor(random() * ALPHABET.length)),
    ).join('');
  return `${pick(8)}-${pick(4)}`;
};

export const ScrambleMessage = UiSchema.TaggedEnum({
  Restarted: { text: Schema.String },
  Stepped: { text: Schema.String, from: Schema.Number },
});

export const ScrambleModel = Schema.Struct({ of: Schema.String, step: Schema.Number });
export type ScrambleModelType = typeof ScrambleModel.Type;

export const scrambleProps = Schema.Struct({
  text: Schema.String,
  reducedMotion: Schema.Boolean,
  className: Schema.optional(Schema.String),
});

/** The model of a scramble that begins on `text`. Reduced motion is read at draw time, not here. */
export const scrambleStart = (text: string): ScrambleModelType => ({ of: text, step: 0 });

/** One step on, unless the scramble moved on since the tick was asked for. */
export const scrambleAdvance = (
  model: ScrambleModelType,
  text: string,
  from: number,
): ScrambleModelType =>
  model.of === text && model.step === from ? { of: text, step: from + 1 } : model;

/**
 * What the display shows. Under reduced motion, and until the first restart lands after
 * `text` changes, the text shows as it is. Reduced motion is read here because a
 * native theme reports it a moment after mount.
 */
export const scrambleShown = (model: ScrambleModelType, text: string, reducedMotion: boolean) =>
  !reducedMotion && model.of === text && model.step < settleStep(text)
    ? scrambleFrame(text, model.step)
    : text;

/** A restart when `text` changed, then one tick per step until the text is settled. */
export const scrambleSubscriptions = (
  model: ScrambleModelType,
  props: { readonly text: string; readonly reducedMotion: boolean },
) => [
  model.of !== props.text &&
    Subscription.make('scramble-text-restart', props.text, (text) =>
      Stream.make(ScrambleMessage.Restarted({ text })),
    ),
  model.of === props.text &&
    !props.reducedMotion &&
    model.step < settleStep(model.of) &&
    Subscription.make('scramble-text-step', [model.of, model.step] as const, ([text, from]) =>
      Stream.fromEffect(Effect.sleep(SCRAMBLE_STEP_MS)).pipe(
        Stream.as(ScrambleMessage.Stepped({ text, from })),
      ),
    ),
];
