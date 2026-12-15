import { Effect, Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

const WIDTHS = [100, 93, 97, 88, 95, 91] as const;

export function skeletonLineWidth(index: number, total: number): number {
  if (total > 1 && index === total - 1) {
    return 62;
  }
  return WIDTHS[(index * 7 + 3) % WIDTHS.length] ?? 95;
}

export const ixSkeletonSwapMessage = UiSchema.TaggedEnum({
  Fired: { show: Schema.Boolean },
  MinVisibleElapsed: {},
  Scrollable: { value: Schema.Boolean },
});

export const ixSkeletonSwapSpec = {
  name: 'IxSkeletonSwap',
  props: Schema.Struct({
    ready: Schema.Boolean,
    delay: Schema.Number,
    minVisible: Schema.Number,
  }),
  model: Schema.Struct({
    visible: Schema.Boolean,
    locked: Schema.Boolean,
    scrollable: Schema.Boolean,
  }),
  message: ixSkeletonSwapMessage,
} as const;

export type IxSkeletonSwapProps = typeof ixSkeletonSwapSpec.props.Type;
export type IxSkeletonSwapModel = typeof ixSkeletonSwapSpec.model.Type;

const definition = Component.define(ixSkeletonSwapSpec);

const state = {
  init: definition.init(({ props }) => {
    const visible = !props.ready && props.delay <= 0;
    return {
      visible,
      locked: visible && props.minVisible > 0,
      scrollable: false,
    };
  }),
  update: definition.update({
    Fired: ($, { show }) => {
      if (show) {
        return $.model.visible
          ? $.model
          : $.evolve({ visible: true, locked: $.props.minVisible > 0 });
      }
      return $.model.visible ? $.evolve({ visible: false, locked: false }) : $.model;
    },
    MinVisibleElapsed: ($) =>
      $.props.ready ? $.evolve({ visible: false, locked: false }) : $.evolve({ locked: false }),
    Scrollable: ($, { value }) =>
      $.model.scrollable === value ? $.model : $.evolve({ scrollable: value }),
  }),
  subscriptions: definition.subscriptions(({ props, model }) => [
    !props.ready &&
      !model.visible &&
      Subscription.make('ix-skeleton-swap-show', Math.max(0, props.delay), (ms) =>
        Stream.fromEffect(ms > 0 ? Effect.sleep(ms) : Effect.void).pipe(
          Stream.as(ixSkeletonSwapMessage.Fired({ show: true })),
        ),
      ),
    model.visible &&
      model.locked &&
      Subscription.make('ix-skeleton-swap-min-visible', Math.max(0, props.minVisible), (ms) =>
        Stream.fromEffect(ms > 0 ? Effect.sleep(ms) : Effect.void).pipe(
          Stream.as(ixSkeletonSwapMessage.MinVisibleElapsed()),
        ),
      ),
    props.ready &&
      model.visible &&
      !model.locked &&
      Subscription.make(
        'ix-skeleton-swap-hide',
        Stream.fromEffect(Effect.void).pipe(
          Stream.as(ixSkeletonSwapMessage.Fired({ show: false })),
        ),
      ),
  ]),
};

type SkeletonSwapUpdate = Component.Update<
  IxSkeletonSwapModel,
  typeof ixSkeletonSwapMessage.Type,
  never,
  IxSkeletonSwapProps
>;

export const ixSkeletonSwapState = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: SkeletonSwapUpdate, message: typeof ixSkeletonSwapMessage.Type) =>
    state.update($, message),
};
