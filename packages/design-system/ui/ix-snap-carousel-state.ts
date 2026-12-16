import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const clampIxSnapIndex = (value: number, count: number): number => {
  const total = Math.max(1, Math.floor(count));
  return Math.max(0, Math.min(total - 1, Math.round(value)));
};

export const ixSnapCarouselMessage = UiSchema.TaggedEnum({
  Resized: { width: Schema.Number },
  DragMoved: { delta: Schema.Number },
  DragEnded: { delta: Schema.Number, velocity: Schema.Number },
  DragCanceled: {},
  GoTo: { to: Schema.Number },
  Move: { dir: Schema.Number },
});

export const ixSnapCarouselEvents = UiSchema.TaggedEnum({
  IndexChanged: { index: Schema.Number },
});

export const ixSnapCarouselSpec = {
  name: 'IxSnapCarousel',
  props: Schema.Struct({
    count: Schema.Number,
    index: Schema.optional(Schema.Number),
    defaultIndex: Schema.Number,
    gap: Schema.Number,
    peek: Schema.Number,
  }),
  model: Schema.Struct({
    index: Schema.Number,
    slideWidth: Schema.Number,
    dragDelta: Schema.NullOr(Schema.Number),
  }),
  message: ixSnapCarouselMessage,
  events: ixSnapCarouselEvents,
} as const;

export type IxSnapCarouselProps = typeof ixSnapCarouselSpec.props.Type;
export type IxSnapCarouselModel = typeof ixSnapCarouselSpec.model.Type;

export function initialIxSnapCarouselModel(props: IxSnapCarouselProps): IxSnapCarouselModel {
  return {
    index: clampIxSnapIndex(props.defaultIndex, props.count),
    slideWidth: 0,
    dragDelta: null,
  };
}

export function ixSnapCarouselScene(props: IxSnapCarouselProps, model: IxSnapCarouselModel) {
  const total = Math.max(1, Math.floor(props.count));
  const index = clampIxSnapIndex(props.index ?? model.index, total);
  const step = model.slideWidth > 0 ? model.slideWidth + props.gap : 0;
  const dragging = model.dragDelta !== null;
  const rawDrag = model.dragDelta ?? 0;
  const minOffset = -(total - 1) * step;
  const baseOffset = -index * step;
  const unclamped = baseOffset + rawDrag;
  let offset = unclamped;
  if (unclamped > 0) {
    offset = unclamped * 0.25;
  } else if (unclamped < minOffset) {
    offset = minOffset + (unclamped - minOffset) * 0.25;
  }
  const target = dragging && step > 0 ? clampIxSnapIndex(-unclamped / step, total) : index;
  return {
    total,
    index,
    shown: dragging ? target : index,
    step,
    offset,
    dragging,
    canPrev: index > 0,
    canNext: index < total - 1,
  };
}

export function resolveIxSnapRelease(
  props: IxSnapCarouselProps,
  model: IxSnapCarouselModel,
  delta: number,
  velocity: number,
): number {
  const scene = ixSnapCarouselScene(props, model);
  if (scene.step <= 0 || scene.total < 2) {
    return scene.index;
  }
  const threshold = Math.max(24, scene.step * 0.2);
  if (Math.abs(delta) >= threshold || Math.abs(velocity) >= 0.45) {
    const dir = delta < 0 ? 1 : -1;
    return clampIxSnapIndex(scene.index + dir, scene.total);
  }
  return scene.index;
}
