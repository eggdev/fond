import * as ResizableLayout from '@repo/design-system/ui/resizable-layout';
import * as ResizableStorage from '@repo/design-system/ui/resizable-storage';
import { Effect, Schema, Stream } from 'effect';
import { Command, Component, Subscription, UiSchema } from 'effect/ui';

// The state of a react-resizable-panels group, shared by the web and native views. The model holds
// the library's two layouts: `eager`, what the group decided (what callbacks, commands and the next
// move read), and `painted`, what is drawn. They differ only after Enter collapses or expands a panel
// from its handle, which the library paints without deciding.

const panelSchema = Schema.Struct({
  id: Schema.String,
  /** The caller gave the id, so it keys the saved layout. */
  given: Schema.Boolean,
  order: Schema.NullOr(Schema.Number),
  collapsedSize: Schema.optional(Schema.Number),
  collapsible: Schema.optional(Schema.Boolean),
  defaultSize: Schema.optional(Schema.Number),
  maxSize: Schema.optional(Schema.Number),
  minSize: Schema.optional(Schema.Number),
});
export type ResizablePanelSpec = typeof panelSchema.Type;
export type ResizableHandleSpec = { readonly id: string; readonly disabled: boolean };
const numbers = Schema.Array(Schema.Number);
const savedSchema = Schema.Struct({
  layout: numbers,
  expandToSizes: Schema.Record(Schema.String, Schema.Number),
});

export const ResizableMessage = UiSchema.TaggedEnum({
  /** The panels as the group last saw them, with the layout saved for them. */
  Synced: { saved: Schema.NullOr(savedSchema) },
  Key: { handle: Schema.String, key: Schema.String, shift: Schema.Boolean },
  /** The group reads right to left, which flips horizontal keys, on the web. */
  Direction: { rtl: Schema.Boolean },
  DragStart: { handle: Schema.String },
  /** How far the pointer moved since the drag started, in percent of the group. */
  Drag: { handle: Schema.String, delta: Schema.Number },
  DragEnd: { handle: Schema.String },
  /** The group's length along its direction, on native. */
  Measured: { extent: Schema.Number },
  Run: {},
});
export const ResizableEvent = UiSchema.TaggedEnum({
  Laid: { layout: numbers },
  Resized: { id: Schema.String, size: Schema.Number, prev: Schema.optional(Schema.Number) },
  Collapsed: { id: Schema.String },
  Expanded: { id: Schema.String },
  Dragging: { id: Schema.String, dragging: Schema.Boolean },
});

export const resizableSpec = {
  name: 'DesignSystemResizablePanelGroup',
  props: Schema.Struct({
    direction: Schema.Literals(['horizontal', 'vertical']),
    panels: Schema.Array(panelSchema),
    handles: Schema.Array(Schema.Struct({ id: Schema.String, disabled: Schema.Boolean })),
    keyboardResizeBy: Schema.Number,
    autoSaveId: Schema.NullOr(Schema.String),
    command: Schema.optional(
      Schema.Struct({
        seq: Schema.Number,
        panel: Schema.String,
        action: Schema.Literals(['collapse', 'expand', 'resize']),
        size: Schema.optional(Schema.Number),
      }),
    ),
  }),
  model: Schema.Struct({
    eager: numbers,
    painted: numbers,
    /** The panels the layouts are for. */
    panels: Schema.Array(panelSchema),
    drag: Schema.NullOr(Schema.Struct({ handle: Schema.String, initial: numbers })),
    /** The size each collapsed panel expands back to. */
    before: Schema.Record(Schema.String, Schema.Number),
    /** The size last reported for each panel. */
    notified: Schema.Record(Schema.String, Schema.Number),
    /** The command `seq` last run, or the one the group mounted with. */
    seen: Schema.NullOr(Schema.Number),
    extent: Schema.Number,
    rtl: Schema.Boolean,
  }),
  message: ResizableMessage,
  events: ResizableEvent,
} as const;

type Props = typeof resizableSpec.props.Type;
type Model = typeof resizableSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof ResizableMessage.Type,
  typeof ResizableEvent.Type,
  Props
>;
type Layout = ReadonlyArray<number>;
type Context = Pick<Model, 'panels' | 'before' | 'notified'>;

const save = Command.make(
  'DesignSystemResizableSave',
  { args: { autoSaveId: Schema.String, key: Schema.String, saved: savedSchema } },
  (args) =>
    Effect.sync(() => ResizableStorage.saveLayout(args.autoSaveId, args.key, args.saved)).pipe(
      Effect.as(Component.noop),
    ),
);

/** `autoSaveId`: what follows every new layout. */
function withSave(step: ReturnType<Update['evolve']>, props: Props, ctx: Context, painted: Layout) {
  const { autoSaveId } = props;
  if (autoSaveId === null || painted.length === 0 || painted.length !== ctx.panels.length) {
    return step;
  }
  return step.run(
    save.make({
      autoSaveId,
      key: ResizableLayout.panelKey(ctx.panels),
      saved: { layout: painted, expandToSizes: ctx.before },
    }),
  );
}

/** The size, collapse and expand callbacks for what changed since the last report. */
function panelEvents(layout: Layout, ctx: Context) {
  const notified = { ...ctx.notified };
  const events: (typeof ResizableEvent.Type)[] = [];
  for (const [index, size] of layout.entries()) {
    const panel = ctx.panels[index];
    const last = panel && notified[panel.id];
    if (panel === undefined || size === last) {
      continue;
    }
    notified[panel.id] = size;
    events.push(ResizableEvent.Resized({ id: panel.id, size, prev: last }));
    const closed = panel.collapsedSize ?? 0;
    if (panel.collapsible) {
      if (
        (last === undefined || ResizableLayout.fuzzyEqual(last, closed)) &&
        !ResizableLayout.fuzzyEqual(size, closed)
      ) {
        events.push(ResizableEvent.Expanded({ id: panel.id }));
      }
      if (
        (last === undefined || !ResizableLayout.fuzzyEqual(last, closed)) &&
        ResizableLayout.fuzzyEqual(size, closed)
      ) {
        events.push(ResizableEvent.Collapsed({ id: panel.id }));
      }
    }
  }
  return { notified, events };
}

/** A layout the group decided: both copies, `onLayout`, the panels' callbacks and the save. */
function commit($: Update, next: Layout, ctx: Context, fields: Partial<Model> = {}) {
  const { notified, events } = panelEvents(next, ctx);
  const step = $.evolve({ ...fields, ...ctx, notified, eager: next, painted: next }).emit(
    ResizableEvent.Laid({ layout: next }),
    ...events,
  );
  return withSave(step, $.props, ctx, next);
}

const contextOf = (model: Model): Context => ({
  panels: model.panels,
  before: model.before,
  notified: model.notified,
});

function adjust($: Update, delta: number, pivots: readonly [number, number], initial?: Layout) {
  return ResizableLayout.adjustLayoutByDelta({
    delta,
    initialLayout: initial ?? $.model.eager,
    panelConstraints: $.model.panels,
    pivotIndices: pivots,
    prevLayout: $.model.eager,
    trigger: initial === undefined ? 'imperative-api' : 'mouse-or-touch',
  });
}

const pivotsOf = (index: number, isLast: boolean): readonly [number, number] =>
  isLast ? [index - 1, index] : [index, index + 1];

/** The pivots and size of a panel moved by a command: the last panel moves the handle before it. */
function target(model: Model, id: string) {
  const index = model.panels.findIndex((panel) => panel.id === id);
  const isLast = index === model.panels.length - 1;
  return {
    panel: model.panels[index],
    size: model.eager[index],
    isLast,
    pivots: pivotsOf(index, isLast),
  };
}

function run($: Update) {
  const { command } = $.props;
  if (command === undefined || command.seq === $.model.seen) {
    return $.model;
  }
  const { panel, size, isLast, pivots } = target($.model, command.panel);
  let ctx = contextOf($.model);
  const fields = { seen: command.seq };
  if (panel === undefined || size === undefined) {
    return $.evolve(fields);
  }
  const closed = panel.collapsedSize ?? 0;
  let goal = size;
  if (command.action === 'resize') {
    goal = command.size ?? size;
  } else if (
    command.action === 'collapse' &&
    panel.collapsible &&
    !ResizableLayout.fuzzyEqual(size, closed)
  ) {
    // The size an expand restores.
    ctx = { ...ctx, before: { ...ctx.before, [panel.id]: size } };
    goal = closed;
  } else if (
    command.action === 'expand' &&
    panel.collapsible &&
    ResizableLayout.fuzzyEqual(size, closed)
  ) {
    const min = command.size ?? panel.minSize ?? 0;
    const prev = ctx.before[panel.id];
    goal = prev !== undefined && prev >= min ? prev : min;
  }
  const next = adjust($, isLast ? size - goal : goal - size, pivots);
  return ResizableLayout.sameLayout($.model.eager, next)
    ? $.evolve({ ...fields, ...ctx })
    : commit($, next, ctx, fields);
}

type PanelLimits = (typeof resizableSpec.props.Type)['panels'][number];

/** Where a panel's size goes when its limits changed: still closed, or held to the new limits. */
function syncedGoal(prev: PanelLimits, panel: PanelLimits, size: number) {
  if (
    prev.collapsible &&
    panel.collapsible &&
    ResizableLayout.fuzzyEqual(size, prev.collapsedSize ?? 0)
  ) {
    return panel.collapsedSize ?? 0;
  }
  if (size < (panel.minSize ?? 0)) {
    return panel.minSize ?? 0;
  }
  return size > (panel.maxSize ?? 100) ? (panel.maxSize ?? 100) : size;
}

/** Panels that came or left: a saved or default layout. The same panels with new limits: held to them. */
function synced($: Update, stored: typeof savedSchema.Type | null) {
  const { panels } = $.props;
  const notified = Object.fromEntries(
    Object.entries($.model.notified).filter(([id]) => panels.some((panel) => panel.id === id)),
  );
  if (!ResizableLayout.sameIds(panels, $.model.panels)) {
    const before = stored?.expandToSizes ?? $.model.before;
    const unsafe =
      stored && stored.layout.length === panels.length
        ? stored.layout
        : ResizableLayout.defaultLayout(panels);
    const next = ResizableLayout.validateLayout(unsafe, panels);
    const ctx = { panels, before, notified };
    return ResizableLayout.sameLayout($.model.eager, next) ? $.evolve(ctx) : commit($, next, ctx);
  }
  let next: Layout = $.model.eager;
  for (const [index, panel] of panels.entries()) {
    const prev = $.model.panels[index];
    const size = next[index];
    if (prev === undefined || size === undefined) {
      continue;
    }
    const goal = syncedGoal(prev, panel, size);
    const isLast = index === panels.length - 1;
    next = ResizableLayout.adjustLayoutByDelta({
      delta: isLast ? size - goal : goal - size,
      initialLayout: next,
      panelConstraints: panels,
      pivotIndices: pivotsOf(index, isLast),
      prevLayout: next,
      trigger: 'imperative-api',
    });
  }
  const ctx = { panels, before: $.model.before, notified };
  return ResizableLayout.sameLayout($.model.eager, next) ? $.evolve(ctx) : commit($, next, ctx);
}

/** Enter on a handle collapses or expands the panel before it: painted and saved, not decided. */
function toggle($: Update, index: number) {
  const { painted, panels } = $.model;
  const size = painted[index];
  const panel = panels[index];
  if (size === undefined || !panel?.collapsible) {
    return $.model;
  }
  const closed = panel.collapsedSize ?? 0;
  const next = ResizableLayout.adjustLayoutByDelta({
    delta: ResizableLayout.fuzzyEqual(size, closed) ? (panel.minSize ?? 0) - closed : closed - size,
    initialLayout: painted,
    panelConstraints: panels,
    pivotIndices: [index, index + 1],
    prevLayout: painted,
    trigger: 'keyboard',
  });
  return next === painted
    ? $.model
    : withSave($.evolve({ painted: next }), $.props, contextOf($.model), next);
}

function pressed($: Update, m: Extract<typeof ResizableMessage.Type, { _tag: 'Key' }>) {
  const index = $.props.handles.findIndex((handle) => handle.id === m.handle);
  if (index === -1 || $.props.handles[index]?.disabled) {
    return $.model;
  }
  if (m.key === 'Enter') {
    return toggle($, index);
  }
  const horizontal = $.props.direction === 'horizontal';
  const delta = ResizableLayout.keyDelta(m.key, m.shift, horizontal, $.props.keyboardResizeBy);
  const next = ResizableLayout.adjustLayoutByDelta({
    delta: horizontal && $.model.rtl ? -delta : delta,
    initialLayout: $.model.drag?.initial ?? $.model.eager,
    panelConstraints: $.model.panels,
    pivotIndices: [index, index + 1],
    prevLayout: $.model.eager,
    trigger: 'keyboard',
  });
  return ResizableLayout.sameLayout($.model.eager, next)
    ? $.model
    : commit($, next, contextOf($.model));
}

export const resizableState = {
  init: ($: { readonly props: Props }): Model => ({
    eager: [],
    painted: [],
    panels: [],
    drag: null,
    before: {},
    notified: {},
    seen: $.props.command?.seq ?? null,
    extent: 0,
    rtl: false,
  }),
  subscriptions: ({ model, props }: { readonly model: Model; readonly props: Props }) => [
    Subscription.make(
      'resizable-sync',
      [props.autoSaveId, ResizableLayout.panelKey(props.panels), JSON.stringify(props.panels)],
      ([autoSaveId, stored]) =>
        Stream.fromEffect(
          Effect.sync(() =>
            ResizableMessage.Synced({
              saved: autoSaveId === null ? null : ResizableStorage.loadLayout(autoSaveId, stored),
            }),
          ),
        ),
    ),
    props.command !== undefined &&
      props.command.seq !== model.seen &&
      Subscription.make('resizable-command', props.command.seq, () =>
        Stream.make(ResizableMessage.Run()),
      ),
  ],
  update: ($: Update, m: typeof ResizableMessage.Type) =>
    ResizableMessage.match(m, {
      Synced: ({ saved }) => synced($, saved),
      Key: (msg) => pressed($, msg),
      Run: () => run($),
      Direction: ({ rtl }) => (rtl === $.model.rtl ? $.model : $.evolve({ rtl })),
      Measured: ({ extent }) => (extent === $.model.extent ? $.model : $.evolve({ extent })),
      DragStart: ({ handle: handleId }) => {
        const handle = $.props.handles.find((candidate) => candidate.id === handleId);
        if (handle === undefined || handle.disabled) {
          return $.model;
        }
        return $.evolve({ drag: { handle: handleId, initial: $.model.eager } }).emit(
          ResizableEvent.Dragging({ id: handleId, dragging: true }),
        );
      },
      Drag: ({ handle: handleId, delta }) => {
        const index = $.props.handles.findIndex((handle) => handle.id === handleId);
        if ($.model.drag?.handle !== handleId || index === -1) {
          return $.model;
        }
        const next = adjust($, delta, [index, index + 1], $.model.drag.initial);
        return ResizableLayout.sameLayout($.model.eager, next)
          ? $.model
          : commit($, next, contextOf($.model));
      },
      DragEnd: ({ handle: handleId }) =>
        $.model.drag?.handle === handleId
          ? $.evolve({ drag: null }).emit(
              ResizableEvent.Dragging({ id: handleId, dragging: false }),
            )
          : $.model,
    }),
};
