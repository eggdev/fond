import * as BlockActivityTerrainData from '@repo/design-system/ui/block-activity-terrain-data';
import type { BlockActivityTerrainOptions } from '@repo/design-system/ui/block-activity-terrain-options';
import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockTerrainScene from '@repo/design-system/ui/block-terrain-scene';
import type { ScenePaint, View } from '@repo/design-system/ui/block-terrain-scene';
import { Clock, Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

const Cam = Schema.Struct({
  yaw: Schema.Number,
  pitch: Schema.Number,
  zoom: Schema.Number,
  x: Schema.Number,
  y: Schema.Number,
});
const Modes = ['terrain', 'heatmap'] as const;

/** The mode a picker value names, or undefined for anything else. */
export const modeOf = (value: string) => Modes.find((mode) => mode === value);

export const BlockActivityTerrainMessage = UiSchema.TaggedEnum({
  SetMode: { mode: Schema.Literals(Modes) },
  SetFigure: { figure: Schema.String },
  /** The hour under the pointer or the keyboard, as `day,hour`; empty for none. */
  Highlight: { cell: Schema.String },
  FlyIn: { cell: Schema.String },
  Reset: {},
  /** Zoom the target by a factor; the view eases there. */
  ZoomBy: { factor: Schema.Number },
  /** A pinch: the view follows the fingers with no easing. */
  Pinch: { factor: Schema.Number },
  /** Turn the target by radians; the view eases there. */
  Nudge: { yaw: Schema.Number, pitch: Schema.Number },
  /** A pointer drag moved by this many pixels. */
  Turn: { dx: Schema.Number, dy: Schema.Number },
  /** A touch drag is this far from where it began (native reports the whole way). */
  Drag: { dx: Schema.Number, dy: Schema.Number },
  Drop: {},
  Frame: {},
  /** The box the terrain is drawn in, in points (native draws into it; the web canvas measures itself). */
  Measured: { width: Schema.Number, height: Schema.Number },
  /** A touch began and ended at these points of the box: a tap when it did not travel. */
  Press: { x: Schema.Number, y: Schema.Number },
  Lift: { x: Schema.Number, y: Schema.Number },
  Retried: {},
});

const BlockActivityTerrainEvents = UiSchema.TaggedEnum({
  FigureChanged: { figure: Schema.String },
  RetryAsked: {},
});

export const blockActivityTerrainSpec = {
  name: 'DesignSystemBlockActivityTerrain',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    /** The person asked for less motion: the view jumps instead of easing. */
    reduced: Schema.optional(Schema.Boolean),
    title: Schema.String,
    subtitle: Schema.String,
    figures: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        label: Schema.String,
        noun: Schema.String,
        counts: Schema.Array(Schema.Array(Schema.Number)),
        change: Schema.Number,
      }),
    ),
    open: Schema.Array(Schema.Tuple([Schema.Number, Schema.Number])),
    defaultFigure: Schema.String,
    defaultMode: Schema.Literals(Modes),
    ...BlockAnalytics.blockStatusProps,
  }),
  model: Schema.Struct({
    mode: Schema.Literals(Modes),
    figure: Schema.String,
    cell: Schema.String,
    flown: Schema.Boolean,
    view: Cam,
    target: Cam,
    /** 0 for the terrain, 1 for the heatmap, between while it flattens. */
    flat: Schema.Number,
    grab: Schema.Struct({ dx: Schema.Number, dy: Schema.Number }),
    size: Schema.Struct({ width: Schema.Number, height: Schema.Number }),
    press: Schema.NullOr(
      Schema.Struct({ x: Schema.Number, y: Schema.Number, moved: Schema.Boolean }),
    ),
  }),
  message: BlockActivityTerrainMessage,
  events: BlockActivityTerrainEvents,
} as const;

const definition = Component.define(blockActivityTerrainSpec);
const Message = BlockActivityTerrainMessage;

export type Model = typeof blockActivityTerrainSpec.model.Type;
export type Props = typeof blockActivityTerrainSpec.props.Type;

/** How fast the view and the flattening close their gaps, in 1/s, and the tick between frames. */
const VIEW_EASE = 7;
const FLAT_EASE = 6;
const TICK_MS = 16;
/** How far a touch may wander and still be a tap, in points. */
const TAP = 6;
const VIEW_KEYS = ['yaw', 'pitch', 'zoom', 'x', 'y'] as const;
const EPSILON = { yaw: 0.0004, pitch: 0.0004, zoom: 0.0008, x: 0.002, y: 0.002 } as const;

const homeView = (mode: Model['mode']): View =>
  mode === 'heatmap' ? BlockTerrainScene.HEAT_VIEW : BlockTerrainScene.TERRAIN_VIEW;
const flatOf = (mode: Model['mode']) => (mode === 'heatmap' ? 1 : 0);

/** True while the view or the flattening still has somewhere to go. */
export const terrainMoving = (model: Model) =>
  model.flat !== flatOf(model.mode) ||
  VIEW_KEYS.some((key) => model.view[key] !== model.target[key]);

type Ctx = Component.Update<
  Model,
  typeof Message.Type,
  typeof BlockActivityTerrainEvents.Type,
  Props
>;

/** Moves the target, kept in range, along with any other change; the view jumps to it when motion is reduced. */
function aim($: Ctx, patch: Partial<Model>, next: Partial<View>) {
  const target: View = { ...$.model.target, ...next };
  const clamped: View = {
    ...target,
    pitch: BlockTerrainScene.clamp(
      target.pitch,
      BlockTerrainScene.PITCH_RANGE[0],
      BlockTerrainScene.PITCH_RANGE[1],
    ),
    zoom: BlockTerrainScene.clamp(
      target.zoom,
      BlockTerrainScene.ZOOM_RANGE[0],
      BlockTerrainScene.ZOOM_RANGE[1],
    ),
  };
  return $.props.reduced === true
    ? $.evolve({
        ...patch,
        target: clamped,
        view: clamped,
        flat: flatOf(patch.mode ?? $.model.mode),
      })
    : $.evolve({ ...patch, target: clamped });
}

/** A drag turns the view and its target together, so the turn is not eased. */
function turn($: Ctx, dx: number, dy: number, patch: Partial<Model>) {
  if ($.model.mode === 'heatmap') {
    return $.evolve(patch);
  }
  const yaw = $.model.view.yaw + dx * 0.008;
  const pitch = BlockTerrainScene.clamp(
    $.model.view.pitch + dy * 0.006,
    BlockTerrainScene.PITCH_RANGE[0],
    BlockTerrainScene.PITCH_RANGE[1],
  );
  return $.evolve({
    ...patch,
    view: { ...$.model.view, yaw, pitch },
    target: { ...$.model.target, yaw, pitch },
  });
}

const fly = (cell: string): Partial<View> => {
  const at = BlockTerrainScene.parseCell(cell);
  return at === null
    ? {}
    : {
        zoom: BlockTerrainScene.FLY_ZOOM,
        x: BlockTerrainScene.worldX(at.hour),
        y: BlockTerrainScene.worldZ(at.day),
      };
};

/** Flies in to an hour, or only highlights it on the heatmap. */
const flyIn = ($: Ctx, cell: string, patch: Partial<Model>) =>
  $.model.mode === 'heatmap'
    ? $.evolve({ ...patch, cell })
    : aim($, { ...patch, cell, flown: true }, fly(cell));
const resetView = ($: Ctx, patch: Partial<Model>) =>
  aim($, { ...patch, cell: '', flown: false }, homeView($.model.mode));

/** The figure picked, or the first one when the props no longer hold it. */
export const figureIn = (props: Props, id: string) =>
  props.figures.find((f) => f.id === id) ?? props.figures[0];

/** The scene of the model's view in a box of this size, painted when `paint` is given. */
export const blockActivityTerrainScene = (
  props: Props,
  model: Model,
  width: number,
  height: number,
  paint?: ScenePaint,
) => {
  const counts = figureIn(props, model.figure)?.counts ?? [];
  return BlockTerrainScene.terrainScene({
    counts,
    max: BlockActivityTerrainData.figureStats(counts).max,
    open: props.open,
    paint,
    view: model.view,
    flat: model.flat,
    width,
    height,
    cell: model.cell,
    dim: model.flown && model.mode === 'terrain',
  });
};

const state = {
  init: definition.init(($) => ({
    mode: $.props.defaultMode,
    figure: $.props.defaultFigure,
    cell: '',
    flown: false,
    view: homeView($.props.defaultMode),
    target: homeView($.props.defaultMode),
    flat: flatOf($.props.defaultMode),
    grab: { dx: 0, dy: 0 },
    size: { width: 0, height: 0 },
    press: null,
  })),
  update: definition.update({
    SetMode: ($, { mode }) => {
      if (mode === $.model.mode) {
        return $.model;
      }
      return aim($, { mode, flown: mode === 'heatmap' ? false : $.model.flown }, homeView(mode));
    },
    SetFigure: ($, { figure }) =>
      $.evolve({ figure }).emit(BlockActivityTerrainEvents.FigureChanged({ figure })),
    Retried: ($) => $.emit(BlockActivityTerrainEvents.RetryAsked()),
    Highlight: ($, { cell }) => ($.model.flown && cell === '' ? $.model : $.evolve({ cell })),
    FlyIn: ($, { cell }) => flyIn($, cell, {}),
    Reset: ($) => resetView($, {}),
    ZoomBy: ($, { factor }) => aim($, {}, { zoom: $.model.target.zoom * factor }),
    Pinch: ($, { factor }) => {
      const zoom = BlockTerrainScene.clamp(
        $.model.view.zoom * factor,
        BlockTerrainScene.ZOOM_RANGE[0],
        BlockTerrainScene.ZOOM_RANGE[1],
      );
      return $.evolve({
        view: { ...$.model.view, zoom },
        target: { ...$.model.target, zoom },
      });
    },
    Nudge: ($, { yaw, pitch }) =>
      $.model.mode === 'heatmap'
        ? $.model
        : aim($, {}, { yaw: $.model.target.yaw + yaw, pitch: $.model.target.pitch + pitch }),
    Turn: ($, { dx, dy }) => turn($, dx, dy, {}),
    Drag: ($, { dx, dy }) =>
      turn($, dx - $.model.grab.dx, dy - $.model.grab.dy, {
        grab: { dx, dy },
        press: $.model.press === null ? null : { ...$.model.press, moved: true },
      }),
    Drop: ($) => $.evolve({ grab: { dx: 0, dy: 0 } }),
    Measured: ($, { width, height }) => $.evolve({ size: { width, height } }),
    Press: ($, { x, y }) => $.evolve({ press: { x, y, moved: false } }),
    Lift: ($, { x, y }) => {
      const { press, size } = $.model;
      const tapped = press !== null && !press.moved && Math.hypot(x - press.x, y - press.y) <= TAP;
      if (!tapped) {
        return $.evolve({ press: null });
      }
      const hit = BlockTerrainScene.pickCell(
        blockActivityTerrainScene($.props, $.model, size.width, size.height).hits,
        x,
        y,
      );
      if (hit === null) {
        return $.model.flown ? resetView($, { press: null }) : $.evolve({ press: null });
      }
      const cell = BlockTerrainScene.cellKey(hit.day, hit.hour);
      return flyIn($, cell, { press: null });
    },
    Frame: ($) => {
      const rate = 1 - Math.exp((-VIEW_EASE * TICK_MS) / 1000);
      const flatRate = 1 - Math.exp((-FLAT_EASE * TICK_MS) / 1000);
      const { view, target } = $.model;
      const eased = (key: (typeof VIEW_KEYS)[number]) => {
        const gap = target[key] - view[key];
        return Math.abs(gap) <= EPSILON[key] ? target[key] : view[key] + gap * rate;
      };
      const goal = flatOf($.model.mode);
      const flat =
        Math.abs(goal - $.model.flat) < 0.002
          ? goal
          : $.model.flat + (goal - $.model.flat) * flatRate;
      return $.evolve({
        flat,
        view: {
          yaw: eased('yaw'),
          pitch: eased('pitch'),
          zoom: eased('zoom'),
          x: eased('x'),
          y: eased('y'),
        },
      });
    },
  }),
  /** Frames run only while something moves; once the view settles nothing is scheduled. */
  subscriptions: definition.subscriptions(({ model }) => [
    terrainMoving(model) &&
      Subscription.make(
        'block-activity-terrain-frames',
        Stream.tick(`${TICK_MS} millis`).pipe(
          Stream.mapEffect(() => Clock.currentTimeMillis),
          Stream.map(() => Message.Frame()),
        ),
      ),
  ]),
};

const blockActivityTerrainStateRaw = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Ctx, message: typeof Message.Type) => state.update($, message),
};

/** What `BlockActivityTerrain(h, options)` hands the component as props. */
export const blockActivityTerrainProps = <M>(
  options: BlockActivityTerrainOptions<M>,
  reduced: boolean,
): Props => ({
  ...(options.className === undefined ? {} : { className: options.className }),
  reduced,
  title: options.title,
  subtitle: options.subtitle ?? '',
  figures: options.figures,
  open: options.openHours ?? BlockActivityTerrainData.ALL_DAY,
  defaultFigure: options.defaultFigure ?? options.figures[0]?.id ?? '',
  defaultMode: options.defaultMode ?? 'terrain',
  ...BlockAnalytics.statusProps(options),
});

/** The options' callbacks, bound to the component's events. */
export const blockActivityTerrainEmit = <M>(options: BlockActivityTerrainOptions<M>) => ({
  FigureChanged: ({ figure }: { readonly figure: string }) => options.onFigureChange?.(figure),
  RetryAsked: () => options.onRetry?.(),
});

export const blockActivityTerrainState = blockActivityTerrainStateRaw;
