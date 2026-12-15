import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import { semanticZoomLabels } from '@repo/design-system/ui/block-semantic-zoom-options';
import type { BlockSemanticZoomOptions } from '@repo/design-system/ui/block-semantic-zoom-options';
import * as BlockSemanticZoomWorld from '@repo/design-system/ui/block-semantic-zoom-world';
import type { MapNode, SemanticWorld } from '@repo/design-system/ui/block-semantic-zoom-world';
import { Effect, Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

export type Cam = {
  readonly x: number;
  readonly y: number;
  readonly w: number;
};

export const MIN_W = 25;
export const MAX_W = 1400;
export const STEP = 1.4;
export const FLIGHT = 0.6;
export const MARGIN = 1.16;
export const TEAM_FONT = 19;
export const TEAM_FADE = [118, 160] as const;
export const PROJECT_READABLE = [2.72, 5.44] as const;
export const ROWS_READABLE = [187, 294] as const;
export const TOUR = ['team-2', 'team-2-p0', 'team-2-p0-t1', 'team-0', 'root'] as const;
export const DWELL_MS = 1800;

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const readable = (px: number, from: number, to: number) => clamp((px - from) / (to - from), 0, 1);

export const lodOpacity = (kind: string, unit: number, pxPerUnit: number) => {
  if (kind === 'team') {
    return 1 - readable(TEAM_FONT * pxPerUnit, TEAM_FADE[0], TEAM_FADE[1]);
  }
  if (kind === 'proj') {
    return readable(unit * pxPerUnit, PROJECT_READABLE[0], PROJECT_READABLE[1]);
  }
  return readable(unit * pxPerUnit, ROWS_READABLE[0], ROWS_READABLE[1]);
};

export const centerOf = (c: Cam) => ({
  x: c.x + c.w / 2,
  y: c.y + (c.w * BlockSemanticZoomWorld.ASPECT) / 2,
});
export const camAt = (cx: number, cy: number, w: number): Cam => ({
  x: cx - w / 2,
  y: cy - (w * BlockSemanticZoomWorld.ASPECT) / 2,
  w,
});

export const frameOf = (w: SemanticWorld, id: string): Cam => {
  const n = w.mapNode(id);
  if (n.kind === 'root') {
    return { x: 0, y: 0, w: BlockSemanticZoomWorld.WORLD_W };
  }
  if (n.kind === 'task' && n.parent !== null) {
    return frameOf(w, n.parent);
  }
  return camAt(
    n.x + n.w / 2,
    n.y + n.h / 2,
    Math.max(n.w * MARGIN, (n.h * MARGIN) / BlockSemanticZoomWorld.ASPECT),
  );
};

export const limitCam = (c: Cam): Cam => {
  const w = clamp(c.w, MIN_W, MAX_W);
  const mid = centerOf(c);
  return camAt(
    clamp(mid.x, 0, BlockSemanticZoomWorld.WORLD_W),
    clamp(mid.y, 0, BlockSemanticZoomWorld.WORLD_H),
    w,
  );
};

export const zoomAt = (c: Cam, factor: number, fx: number, fy: number): Cam => {
  const w = clamp(c.w / factor, MIN_W, MAX_W);
  const ax = c.x + fx * c.w;
  const ay = c.y + fy * c.w * BlockSemanticZoomWorld.ASPECT;
  return { x: ax - fx * w, y: ay - fy * w * BlockSemanticZoomWorld.ASPECT, w };
};

export const zoomText = (c: Cam) => `${(BlockSemanticZoomWorld.WORLD_W / c.w).toFixed(1)}x`;
export const ancestorAt = (w: SemanticWorld, id: string, depth: number) => w.pathTo(id)[depth]?.id;

export function findSiblingNode(w: SemanticWorld, selected: string, dx: number, dy: number) {
  const here = w.mapNode(selected);
  const cx = here.x + here.w / 2;
  const cy = here.y + here.h / 2;
  let best: MapNode | undefined;
  let bestScore = Infinity;
  for (const id of w.mapNode(here.parent ?? 'root').children) {
    if (id === selected) {
      continue;
    }
    const s = w.mapNode(id);
    const ox = s.x + s.w / 2 - cx;
    const oy = s.y + s.h / 2 - cy;
    const along = ox * dx + oy * dy;
    if (along <= 0.5) {
      continue;
    }
    const across = Math.abs(dx === 0 ? ox : oy);
    const score = along + 2 * across;
    if (score < bestScore) {
      best = s;
      bestScore = score;
    }
  }
  return best;
}

export const BlockSemanticZoomMessage = UiSchema.TaggedEnum({
  State: {
    selected: Schema.String,
    focus: Schema.String,
    zoom: Schema.String,
    touring: Schema.Boolean,
  },
  FlyInto: { id: Schema.String },
  ZoomBy: { factor: Schema.Number },
  ToggleTour: {},
  TourStep: { step: Schema.Number },
  Retried: {},
});

const BlockSemanticZoomEvents = UiSchema.TaggedEnum({
  Opened: { id: Schema.String },
  RetryAsked: {},
});

const Task = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  status: Schema.Literals(['open', 'done', 'blocked']),
  due: Schema.NullOr(Schema.String),
  owner: Schema.String,
});

export const blockSemanticZoomSpec = {
  name: 'DesignSystemBlockSemanticZoom',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    title: Schema.String,
    subtitle: Schema.String,
    rootName: Schema.String,
    teams: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        name: Schema.String,
        projects: Schema.Array(
          Schema.Struct({ id: Schema.String, name: Schema.String, tasks: Schema.Array(Task) }),
        ),
      }),
    ),
    people: Schema.Array(
      Schema.Struct({ id: Schema.String, name: Schema.String, initials: Schema.String }),
    ),
    ...BlockAnalytics.blockStatusProps,
  }),
  model: Schema.Struct({
    selected: Schema.String,
    focus: Schema.String,
    zoom: Schema.String,
    touring: Schema.Boolean,
    camX: Schema.Number,
    camY: Schema.Number,
    camW: Schema.Number,
    tourStep: Schema.Number,
  }),
  message: BlockSemanticZoomMessage,
  events: BlockSemanticZoomEvents,
} as const;

type Props = typeof blockSemanticZoomSpec.props.Type;
/** The map of the props' work. */
export const worldFor = (props: Props) =>
  BlockSemanticZoomWorld.semanticWorldOf(props.teams, props.rootName);

const definition = Component.define(blockSemanticZoomSpec);
const Message = BlockSemanticZoomMessage;

const applyFlyInto = (w: SemanticWorld, id: string, cameFrom?: string) => {
  const n = w.mapNode(id);
  const cam = limitCam(frameOf(w, id));
  if (n.kind === 'task' && n.parent !== null) {
    return {
      focus: n.parent,
      selected: id,
      camX: cam.x,
      camY: cam.y,
      camW: cam.w,
      zoom: zoomText(cam),
    };
  }
  const selected =
    cameFrom !== undefined && n.children.includes(cameFrom) ? cameFrom : (n.children[0] ?? id);
  return {
    focus: id,
    selected,
    camX: cam.x,
    camY: cam.y,
    camW: cam.w,
    zoom: zoomText(cam),
  };
};

type Model = typeof blockSemanticZoomSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  typeof BlockSemanticZoomEvents.Type,
  Props
>;

/** The original id of a node the caller named, for `onOpen`. */
const sourceId = (props: Props, nodeId: string) => {
  const [, ti, pi, ki] = /^team-(\d+)(?:-p(\d+))?(?:-t(\d+))?$/u.exec(nodeId) ?? [];
  const team = props.teams[Number(ti)];
  const project = pi === undefined ? undefined : team?.projects[Number(pi)];
  const task = ki === undefined ? undefined : project?.tasks[Number(ki)];
  return task?.id ?? project?.id ?? team?.id ?? '';
};

const state = {
  init: definition.init(() => ({
    selected: 'team-0',
    focus: 'root',
    zoom: '1.0x',
    touring: false,
    camX: 0,
    camY: 0,
    camW: BlockSemanticZoomWorld.WORLD_W,
    tourStep: 0,
  })),
  update: ($: Update, message: typeof Message.Type) =>
    Message.match(message, {
      State: ({ selected, focus, zoom, touring }) => $.evolve({ selected, focus, zoom, touring }),
      FlyInto: ({ id }) => {
        const next = $.evolve({ ...applyFlyInto(worldFor($.props), id), touring: false });
        const opened = sourceId($.props, id);
        return opened === '' ? next : next.emit(BlockSemanticZoomEvents.Opened({ id: opened }));
      },
      Retried: () => $.emit(BlockSemanticZoomEvents.RetryAsked()),
      ZoomBy: ({ factor }) => {
        const next = limitCam(
          zoomAt({ x: $.model.camX, y: $.model.camY, w: $.model.camW }, factor, 0.5, 0.5),
        );
        return $.evolve({
          camX: next.x,
          camY: next.y,
          camW: next.w,
          zoom: zoomText(next),
          touring: false,
        });
      },
      ToggleTour: () => {
        if ($.model.touring) {
          return $.evolve({ touring: false });
        }
        const first = TOUR[0];
        return $.evolve({ ...applyFlyInto(worldFor($.props), first), touring: true, tourStep: 0 });
      },
      TourStep: ({ step }) => {
        if (!$.model.touring || step >= TOUR.length) {
          return $.evolve({ touring: false });
        }
        const targetId = TOUR[step] ?? 'root';
        return $.evolve({ ...applyFlyInto(worldFor($.props), targetId), tourStep: step });
      },
    }),
  subscriptions: definition.subscriptions(({ model }) => [
    model.touring &&
      Subscription.make('block-semantic-zoom-tour', model.tourStep, (step) =>
        Stream.fromEffect(Effect.sleep(`${DWELL_MS} millis`)).pipe(
          Stream.as(Message.TourStep({ step: step + 1 })),
        ),
      ),
  ]),
};

/** What `BlockSemanticZoom(h, options)` hands the component as props. */
export const blockSemanticZoomProps = <M>(options: BlockSemanticZoomOptions<M>): Props => ({
  ...(options.className === undefined ? {} : { className: options.className }),
  title: options.title,
  subtitle: options.subtitle ?? '',
  rootName: options.rootName,
  teams: options.teams,
  people: options.people,
  ...BlockAnalytics.statusProps(options),
});

/** The options' callbacks, bound to the component's events. */
export const blockSemanticZoomEmit = <M>(options: BlockSemanticZoomOptions<M>) => ({
  Opened: ({ id }: { readonly id: string }) => options.onOpen?.(id),
  RetryAsked: () => options.onRetry?.(),
});

/** `2026-11-20` as a local date. */
const dayOf = (iso: string) => {
  const [y = 1970, m = 1, d = 1] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** What a view draws from the props and model: the map, the words and a node's description. */
export function blockSemanticZoomView(props: Props) {
  const labels = BlockAnalytics.withLabels(semanticZoomLabels, props.labels);
  const world = worldFor(props);
  const int = BlockAnalytics.count(props.locale);
  const pct = BlockAnalytics.percent(props.locale, 0);
  const dateFmt = new Intl.DateTimeFormat(props.locale, { day: 'numeric', month: 'short' });
  const dateOf = (iso: string | null) =>
    iso === null || iso === '' ? '' : dateFmt.format(dayOf(iso));
  const levelName = {
    root: labels.company,
    team: labels.team,
    project: labels.project,
    task: labels.task,
  };
  const peopleById = new Map(props.people.map((p) => [p.id, p]));
  const describe = (id: string) => {
    const n = world.mapNode(id);
    const share = BlockSemanticZoomWorld.mapPercent(n);
    const sentence = BlockAnalytics.fill(n.stats.open === 1 ? labels.openTask : labels.openTasks, {
      name: n.name,
      count: int(n.stats.open),
      pct: pct(share),
    });
    return {
      name: n.name,
      level: levelName[n.kind],
      open: n.stats.open,
      blocked: n.stats.blocked,
      nextDue: n.stats.nextDue === '' ? labels.nothingDue : dateOf(n.stats.nextDue),
      progress: BlockAnalytics.fill(labels.progress, {
        done: int(n.stats.done),
        total: int(n.stats.total),
      }),
      percent: share,
      people: n.stats.people.map((p) => ({
        initials: peopleById.get(p)?.initials ?? p,
        name: peopleById.get(p)?.name ?? p,
      })),
      status: n.children.length > 0 ? `${sentence} ${labels.enterZooms}` : sentence,
    };
  };
  /** What a task row says on its right: done, or when it is due. */
  const rightText = (n: MapNode): string => {
    if (!n.task) {
      return '';
    }
    if (n.task.status === 'done') {
      return labels.done;
    }
    return BlockAnalytics.fill(n.task.status === 'blocked' ? labels.blockedDue : labels.due, {
      date: dateOf(n.task.due),
    });
  };
  return {
    labels,
    world,
    describe,
    rightText,
    isEmpty: props.teams.length === 0,
  };
}

export const blockSemanticZoomState = state;
