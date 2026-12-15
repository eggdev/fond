import * as Native from '@effect/ui-native/Native';
import { textEffects } from '@repo/design-system/ui/native/styles/text-effects';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as UiShimmeringTextOptions from '@repo/design-system/ui/shimmering-text-options';
import type { ShimmeringTextOptions } from '@repo/design-system/ui/shimmering-text-options';
import { Effect, Schema, Stream } from 'effect';
import { Subscription, UiSchema } from 'effect/ui';

const Message = UiSchema.TaggedEnum({ Stepped: { from: Schema.Number } });

/** Steps in one sweep, rest included: the peak moves one letter per step. */
const cycleSteps = (props: {
  readonly text: string;
  readonly stagger: number;
  readonly rise: number;
  readonly pause: number;
}) =>
  Math.ceil(
    UiShimmeringTextOptions.shimmerCycle(
      [...props.text].length,
      props.stagger,
      props.rise,
      props.pause,
    ) / props.stagger,
  );

/** How bright the letter at `index` is at `phase`, 0 at the base color and 1 at the peak. */

const Control = Native.component({
  name: 'ShimmeringText',
  props: Schema.Struct({
    text: Schema.String,
    stagger: Schema.Number,
    rise: Schema.Number,
    pause: Schema.Number,
    reducedMotion: Schema.Boolean,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({ phase: Schema.Number }),
  message: Message,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => ({ phase: 0 }),
  update: {
    Stepped: ($, { from }) =>
      from === $.model.phase ? $.evolve({ phase: (from + 1) % cycleSteps($.props) }) : $.model,
  },
  subscriptions: ({ model, props }) => [
    !props.reducedMotion &&
      Subscription.make('shimmering-text-step', model.phase, (from) =>
        Stream.fromEffect(Effect.sleep(Math.round(props.stagger * 1000))).pipe(
          Stream.as(Message.Stepped({ from })),
        ),
      ),
  ],
  view: (h, model) => {
    const { text, stagger, rise, reducedMotion } = h.props;
    const s = textEffects(h.reads.theme);
    const root = h.view
      .prop('accessible', true)
      .prop('accessibilityLabel', text)
      .style({ flexDirection: 'row', flexWrap: 'wrap' });
    return (
      h.props.className === undefined ? root : root.prop('className', h.props.className)
    ).children(
      [...text].map((letter, index) => {
        const intensity = reducedMotion
          ? 0
          : UiShimmeringTextOptions.shimmerIntensity(index, model.phase, stagger, rise);
        return h.view
          .key(`${index}`)
          .prop('accessibilityElementsHidden', true)
          .children(
            h.text.key('base').style(s.shimmer.text).children(letter),
            h.text
              .key('peak')
              .style({
                ...s.shimmer.text,
                color: h.reads.theme.fg,
                position: 'absolute',
                opacity: intensity,
              })
              .children(letter),
          );
      }),
    );
  },
});

/** A band of light that sweeps across the letters of a line; it holds still under reduced motion. */
export const shimmeringText = <M>(h: ThemedH<M>, options: ShimmeringTextOptions) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      text: options.text,
      stagger: options.stagger ?? UiShimmeringTextOptions.SHIMMER_STAGGER,
      rise: options.rise ?? UiShimmeringTextOptions.SHIMMER_RISE,
      pause: options.pause ?? UiShimmeringTextOptions.SHIMMER_PAUSE,
      reducedMotion: options.reducedMotion ?? h.reads.theme.reducedMotion ?? false,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
