import type {
  TextRevealGroup,
  TextRevealSplit,
} from '@repo/design-system/ui/ix-text-reveal-options';
import { Effect, Schema, Stream } from 'effect';
import { Subscription, UiSchema } from 'effect/ui';

export const TEXT_REVEAL_DURATION = 0.6;

export function textRevealGroups(options: {
  readonly text: string;
  readonly by?: TextRevealSplit | undefined;
  readonly stagger?: number | undefined;
  readonly maxDuration?: number | undefined;
}) {
  const by = options.by ?? 'word';
  const stagger = options.stagger ?? 0.055;
  const maxDuration = options.maxDuration ?? 1.6;
  const words = options.text.trim().length > 0 ? options.text.trim().split(/\s+/u) : [];

  let index = 0;
  const groups: TextRevealGroup[] = words.map((word, w) => {
    if (by === 'character') {
      return {
        key: `w${w}`,
        units: [...word].map((char, c) => ({
          key: `w${w}c${c}`,
          text: char,
          index: index++,
        })),
      };
    }
    return {
      key: `w${w}`,
      units: [{ key: `w${w}`, text: word, index: index++ }],
    };
  });

  const count = index;
  const span = Math.max(0, maxDuration - TEXT_REVEAL_DURATION);
  const step = count > 1 ? Math.min(stagger, span / (count - 1)) : 0;
  const duration = count > 1 ? (count - 1) * step + TEXT_REVEAL_DURATION : TEXT_REVEAL_DURATION;
  return { groups, count, step, duration };
}

export const ixTextRevealMessage = UiSchema.TaggedEnum({
  Seen: {},
  Left: {},
  Replayed: {},
  Stepped: { generation: Schema.Number, from: Schema.Number },
});

export const ixTextRevealSpec = {
  name: 'IxTextReveal',
  props: Schema.Struct({
    text: Schema.String,
    by: Schema.Literals(['word', 'character']),
    stagger: Schema.Number,
    maxDuration: Schema.Number,
    startOnView: Schema.Boolean,
    play: Schema.Boolean,
    once: Schema.Boolean,
    amount: Schema.Number,
    showReplay: Schema.Boolean,
    replayLabel: Schema.String,
    reducedMotion: Schema.Boolean,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    inView: Schema.Boolean,
    generation: Schema.Number,
    revealed: Schema.Number,
  }),
  message: ixTextRevealMessage,
} as const;

export type IxTextRevealProps = typeof ixTextRevealSpec.props.Type;
export type IxTextRevealModel = typeof ixTextRevealSpec.model.Type;

export function ixTextRevealInitial(props: IxTextRevealProps): IxTextRevealModel {
  const { count } = textRevealGroups(props);
  const inView = !props.startOnView;
  return {
    inView,
    generation: 0,
    revealed: props.reducedMotion ? count : 0,
  };
}

export function ixTextRevealSubscriptions(model: IxTextRevealModel, props: IxTextRevealProps) {
  const { count, step } = textRevealGroups(props);
  const started = props.play && (!props.startOnView || model.inView);
  const active = started && !props.reducedMotion && model.revealed < count;
  const delayMs = Math.max(16, Math.round(step * 1000));
  return [
    active &&
      Subscription.make('ix-text-reveal-step', `${model.generation}:${model.revealed}`, () =>
        Stream.fromEffect(Effect.sleep(delayMs)).pipe(
          Stream.as(
            ixTextRevealMessage.Stepped({
              generation: model.generation,
              from: model.revealed,
            }),
          ),
        ),
      ),
  ];
}
