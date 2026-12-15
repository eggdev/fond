import type { DrawerOptions } from '@repo/design-system/ui/disclosure-options';
import * as DrawerGesture from '@repo/design-system/ui/drawer-gesture';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

const snapPoint = Schema.Union([Schema.Number, Schema.TemplateLiteral([Schema.Number, 'px'])]);
const openField = { open: Schema.Boolean };
export const DrawerMessage = UiSchema.TaggedEnum({
  Open: openField,
  Shown: {},
  Measure: { width: Schema.Number, height: Schema.Number, extent: Schema.Number },
  Viewport: { width: Schema.Number, height: Schema.Number },
  Panel: { extent: Schema.Number },
  Move: { delta: Schema.Number },
  Release: { delta: Schema.Number, velocity: Schema.Number },
  Cancel: {},
  Cycle: {},
  Previous: {},
});
const events = UiSchema.TaggedEnum({
  Changed: openField,
  Snapped: { point: Schema.NullOr(snapPoint) },
});
export const drawerSpec = {
  name: 'DesignSystemDrawer',
  props: Schema.Struct({
    uid: Schema.String,
    open: Schema.optional(Schema.Boolean),
    initialOpen: Schema.Boolean,
    direction: Schema.Literals(['bottom', 'top', 'left', 'right']),
    snapPoints: Schema.Array(snapPoint),
    active: Schema.optional(Schema.NullOr(snapPoint)),
    handleOnly: Schema.Boolean,
    sequential: Schema.Boolean,
    dismissible: Schema.Boolean,
    threshold: Schema.Number,
    modal: Schema.Union([Schema.Boolean, Schema.Literal('trap-focus')]),
    fade: Schema.Number,
  }),
  model: Schema.Struct({
    open: Schema.Boolean,
    snap: Schema.NullOr(snapPoint),
    delta: Schema.NullOr(Schema.Number),
    width: Schema.Number,
    height: Schema.Number,
    extent: Schema.Number,
  }),
  message: DrawerMessage,
  events,
} as const;
type Props = typeof drawerSpec.props.Type;
type Model = typeof drawerSpec.model.Type;
type Update = Component.Update<Model, typeof DrawerMessage.Type, typeof events.Type, Props>;
type Release = ReturnType<typeof DrawerGesture.nextDrawerHandleSnap>;
export function drawerPresentation(p: Props, m: Model) {
  const geometry = DrawerGesture.drawerSnapGeometry(p.direction, m, p.snapPoints);
  const current = p.active === undefined ? m.snap : p.active;
  const index = Math.max(0, current === null ? -1 : p.snapPoints.indexOf(current));
  const base = geometry.offsets[index] ?? 0;
  const delta = m.delta ?? 0;
  const distance = DrawerGesture.drawerDraggedDistance(p.direction, delta);
  let offset = base + delta;
  if (geometry.offsets.length) {
    offset = DrawerGesture.clampDrawerSnapOffset(p.direction, offset, geometry.offsets);
  } else if (distance > 0) {
    offset = Math.sign(delta) * Math.max(0, 8 * (Math.log(distance + 1) - 2));
  }
  const fadeAt = Math.min(p.fade, geometry.offsets.length - 1);
  let opacity = 1;
  if (fadeAt > 0) {
    const start = geometry.offsets[fadeAt - 1] ?? 0;
    const end = geometry.offsets[fadeAt] ?? 0;
    opacity = start === end ? 1 : Math.max(0, Math.min(1, (offset - start) / (end - start)));
  } else if (!geometry.offsets.length && m.extent > 0) {
    opacity = Math.max(0, 1 - Math.max(0, -distance) / m.extent);
  }
  return {
    ...geometry,
    index,
    offset,
    opacity,
    vertical: p.direction === 'top' || p.direction === 'bottom',
    open: p.open ?? m.open,
    dragging: m.delta !== null,
  };
}
function setOpen($: Update, isOpen: boolean) {
  if ((!isOpen && !$.props.dismissible) || ($.props.open ?? $.model.open) === isOpen) {
    return $.evolve({ delta: null });
  }
  const next = $.evolve({
    delta: null,
    open: $.props.open ?? isOpen,
    snap: isOpen ? $.model.snap : ($.props.snapPoints[0] ?? null),
  });
  const first = $.props.snapPoints[0];
  const changed = next.emit(events.Changed({ open: isOpen }));
  // A drawer opens at its first snap point, also when the caller holds the active one.
  // The reset waits for the open, not the close, so the closing drawer keeps sliding away.
  return isOpen && first !== undefined && $.props.active !== undefined && $.props.active !== first
    ? changed.emit(events.Snapped({ point: first }))
    : changed;
}
function settle($: Update, result: Release) {
  if (result.kind === 'close') {
    return setOpen($, false);
  }
  const next = $.evolve({ delta: null });
  if (result.kind === 'stay') {
    return next;
  }
  const value = $.props.snapPoints[result.index];
  if (
    value === undefined ||
    value === ($.props.active === undefined ? $.model.snap : $.props.active)
  ) {
    return next;
  }
  return $.evolve({ delta: null, snap: $.props.active === undefined ? value : $.model.snap }).emit(
    events.Snapped({ point: value }),
  );
}
export const drawerBehavior = {
  init: Component.define(drawerSpec).init(($) => ({
    open: $.props.initialOpen,
    snap: $.props.snapPoints[0] ?? null,
    delta: null,
    width: 0,
    height: 0,
    extent: 0,
  })),
  update: ($: Update, m: typeof DrawerMessage.Type) => {
    const p = $.props;
    return DrawerMessage.match(m, {
      Shown: () => $.model,
      Open: ({ open }) => setOpen($, open),
      Move: ({ delta }) => $.evolve({ delta }),
      Viewport: ({ width, height }) => $.evolve({ width, height }),
      Panel: ({ extent }) => $.evolve({ extent }),
      Measure: ({ width, height, extent }) => $.evolve({ width, height, extent }),
      Cancel: () => $.evolve({ delta: null }),
      Cycle: () =>
        settle(
          $,
          DrawerGesture.nextDrawerHandleSnap(
            drawerPresentation(p, $.model).index,
            p.snapPoints.length,
            p.dismissible,
          ),
        ),
      Previous: () =>
        settle($, {
          kind: 'snap',
          index: Math.max(0, drawerPresentation(p, $.model).index - 1),
        }),
      Release: ({ delta, velocity: rawVelocity }) => {
        const scene = drawerPresentation(p, $.model);
        const draggedDistance = DrawerGesture.drawerDraggedDistance(p.direction, delta);
        const velocity = Math.abs(rawVelocity);
        return settle(
          $,
          p.snapPoints.length
            ? DrawerGesture.releaseDrawerSnap({
                direction: p.direction,
                offsets: scene.offsets,
                activeIndex: scene.index,
                draggedDistance,
                velocity,
                dimension: scene.dimension,
                sequential: p.sequential,
                dismissible: p.dismissible,
              })
            : DrawerGesture.releaseDrawerWithoutSnaps({
                swipeOffset: delta,
                draggedDistance,
                velocity,
                dimension: Math.min($.model.extent, scene.dimension),
                closeThreshold: p.threshold,
                dismissible: p.dismissible,
              }),
        );
      },
    });
  },
};
export function drawerBindings<M, Parts, Content>(
  o: DrawerOptions<M, Parts, Content>,
  uid: string,
) {
  const points = o.snapPoints ?? [];
  return {
    key: o.key,
    props: {
      uid,
      open: o.open,
      initialOpen: o.defaultOpen ?? false,
      direction: o.direction ?? 'bottom',
      snapPoints: points,
      active: o.activeSnapPoint,
      handleOnly: o.handleOnly ?? false,
      sequential: o.snapToSequentialPoint ?? false,
      dismissible: o.dismissible ?? true,
      threshold: o.closeThreshold ?? 0.25,
      modal: o.modal ?? true,
      fade: o.fadeFromIndex ?? points.length - 1,
    },
    onEmit: {
      Changed: ({ open }: { open: boolean }) => o.onOpenChange?.(open),
      Snapped: ({ point }: { point: typeof snapPoint.Type | null }) => o.onSnapPointChange?.(point),
    },
  };
}
