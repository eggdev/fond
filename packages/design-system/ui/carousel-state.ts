import * as CarouselGeometry from '@repo/design-system/ui/carousel-geometry';
import type { CarouselOptions } from '@repo/design-system/ui/carousel-options';
import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';

export const carouselMessage = UiSchema.TaggedEnum({
  /** The size of the scrolled content along the axis. */
  View: { size: Schema.Number },
  /** The size of one slide along the axis. */
  Slide: { size: Schema.Number },
  Previous: {},
  Next: {},
  Drag: { delta: Schema.Number },
  Release: { delta: Schema.Number, velocity: Schema.Number },
  Cancel: {},
});
const events = UiSchema.TaggedEnum({
  Selected: { index: Schema.Number, count: Schema.Number },
});
export const carouselSpec = {
  name: 'DesignSystemCarousel',
  props: Schema.Struct({
    count: Schema.Number,
    orientation: Schema.Literals(['horizontal', 'vertical']),
    loop: Schema.Boolean,
    draggable: Schema.Boolean,
    index: Schema.optional(Schema.Number),
    defaultIndex: Schema.Number,
    label: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    index: Schema.Number,
    view: Schema.Number,
    slide: Schema.Number,
    drag: Schema.NullOr(Schema.Number),
  }),
  message: carouselMessage,
  events,
} as const;
type Props = typeof carouselSpec.props.Type;
type Model = typeof carouselSpec.model.Type;
type Update = Component.Update<Model, typeof carouselMessage.Type, typeof events.Type, Props>;

/** What the views draw: the snaps, the selected one, the buttons and where the content sits. */
export function carouselPresentation(p: Props, m: Model) {
  const snaps = CarouselGeometry.carouselSnaps(p.count, m.view, m.slide);
  const last = Math.max(0, snaps.length - 1);
  const index = Math.min(last, Math.max(0, p.index ?? m.index));
  const movable = snaps.length > 1;
  return {
    snaps,
    count: snaps.length,
    index,
    last,
    vertical: p.orientation === 'vertical',
    canPrevious: movable && (p.loop || index > 0),
    canNext: movable && (p.loop || index < last),
    offset: CarouselGeometry.carouselOffset(snaps, index, m.drag ?? 0),
    dragging: m.drag !== null,
  };
}

function select($: Update, target: number) {
  const scene = carouselPresentation($.props, $.model);
  if (target === scene.index) {
    return $.evolve({ drag: null });
  }
  const next = $.evolve({
    drag: null,
    index: $.props.index === undefined ? target : $.model.index,
  });
  return next.emit(events.Selected({ index: target, count: scene.count }));
}

export const carouselBehavior = {
  init: ($: { readonly props: Props }) => ({
    index: $.props.defaultIndex,
    view: 0,
    slide: 0,
    drag: null,
  }),
  update: ($: Update, m: typeof carouselMessage.Type) => {
    const scene = carouselPresentation($.props, $.model);
    return carouselMessage.match(m, {
      View: ({ size }) => (size === $.model.view ? $.model : $.evolve({ view: size })),
      Slide: ({ size }) => (size === $.model.slide ? $.model : $.evolve({ slide: size })),
      Previous: () =>
        scene.canPrevious
          ? select($, CarouselGeometry.carouselStep(scene.index, -1, scene.last, $.props.loop))
          : $.model,
      Next: () =>
        scene.canNext
          ? select($, CarouselGeometry.carouselStep(scene.index, 1, scene.last, $.props.loop))
          : $.model,
      Drag: ({ delta }) => ($.props.draggable ? $.evolve({ drag: delta }) : $.model),
      Cancel: () => $.evolve({ drag: null }),
      Release: ({ delta, velocity }) =>
        select(
          $,
          CarouselGeometry.carouselRelease({
            delta,
            velocity,
            slide: $.model.slide,
            index: scene.index,
            last: scene.last,
            loop: $.props.loop,
          }),
        ),
    });
  },
};

export function carouselBindings<M, Parts, Content>(o: CarouselOptions<M, Parts, Content>) {
  return {
    key: o.key,
    props: {
      count: o.count,
      orientation: o.orientation ?? 'horizontal',
      loop: o.loop ?? false,
      draggable: o.draggable ?? true,
      index: o.index,
      defaultIndex: o.defaultIndex ?? 0,
      label: o.label,
    },
    onEmit: {
      Selected: ({ index, count }: { index: number; count: number }) =>
        o.onSelect?.({ index, count }),
    },
  };
}
