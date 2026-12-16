import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import { globeOf } from '@repo/design-system/ui/block-revenue-globe-day';
import * as BlockRevenueGlobeGeo from '@repo/design-system/ui/block-revenue-globe-geo';
import { revenueGlobeLabels } from '@repo/design-system/ui/block-revenue-globe-options';
import type { BlockRevenueGlobeOptions } from '@repo/design-system/ui/block-revenue-globe-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const GLOBE_HOME = { yaw: -0.05, pitch: 0.5, zoom: 1 } as const;
const FOCUS_ZOOM = 1.35;
const REPLAY_STEP_MIN = 30;
const REPLAY_TICK_MS = 50;

export const BlockRevenueGlobeMessage = UiSchema.TaggedEnum({
  Select: { city: Schema.String },
  Replay: {},
  ReplayTick: {},
  Seek: { to: Schema.Number },
  ToggleSpin: {},
  Turned: { dyaw: Schema.Number, dpitch: Schema.Number },
  Zoom: { dir: Schema.String },
  Reset: {},
  Retried: {},
});

const BlockRevenueGlobeEvents = UiSchema.TaggedEnum({
  CitySelected: { city: Schema.String },
  RetryAsked: {},
});

export const blockRevenueGlobeSpec = {
  name: 'DesignSystemBlockRevenueGlobe',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    title: Schema.String,
    subtitle: Schema.String,
    regions: Schema.Array(Schema.Struct({ id: Schema.String, label: Schema.String })),
    cities: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        name: Schema.String,
        lon: Schema.Number,
        lat: Schema.Number,
        region: Schema.String,
      }),
    ),
    payments: Schema.Array(
      Schema.Struct({ city: Schema.String, at: Schema.Number, amount: Schema.Number }),
    ),
    headOffice: Schema.Struct({ name: Schema.String, lon: Schema.Number, lat: Schema.Number }),
    now: Schema.Number,
    currency: Schema.String,
    ...BlockAnalytics.blockStatusProps,
  }),
  model: Schema.Struct({
    t: Schema.Number,
    replaying: Schema.Boolean,
    spin: Schema.Boolean,
    city: Schema.String,
    yaw: Schema.Number,
    pitch: Schema.Number,
    zoom: Schema.Number,
  }),
  message: BlockRevenueGlobeMessage,
  events: BlockRevenueGlobeEvents,
} as const;

type Props = typeof blockRevenueGlobeSpec.props.Type;
const globes = new WeakMap<
  object,
  {
    readonly globe: ReturnType<typeof globeOf>;
    readonly cities: Props['cities'];
    readonly regions: Props['regions'];
    readonly headOffice: Props['headOffice'];
  }
>();
/** The day worked out once per payments list, and again when its cities, regions or head office change. */
export const globeFor = (props: Props) => {
  const hit = globes.get(props.payments);
  if (
    hit !== undefined &&
    hit.cities === props.cities &&
    hit.regions === props.regions &&
    hit.headOffice.lon === props.headOffice.lon &&
    hit.headOffice.lat === props.headOffice.lat
  ) {
    return hit.globe;
  }
  const globe = globeOf(props);
  globes.set(props.payments, {
    globe,
    cities: props.cities,
    regions: props.regions,
    headOffice: props.headOffice,
  });
  return globe;
};

const definition = Component.define(blockRevenueGlobeSpec);
type Model = typeof blockRevenueGlobeSpec.model.Type;
const Message = BlockRevenueGlobeMessage;

type Update = Component.Update<
  Model,
  typeof Message.Type,
  typeof BlockRevenueGlobeEvents.Type,
  Props
>;

const state = {
  init: definition.init(($) => ({
    t: $.props.now,
    replaying: false,
    spin: true,
    city: '',
    yaw: GLOBE_HOME.yaw,
    pitch: GLOBE_HOME.pitch,
    zoom: GLOBE_HOME.zoom,
  })),
  update: ($: Update, message: typeof Message.Type) =>
    Message.match(message, {
      Select: ({ city }) => {
        const c = $.props.cities.find((x) => x.id === city);
        if (c === undefined) {
          return $.evolve({ city: '', zoom: GLOBE_HOME.zoom });
        }
        return $.evolve({
          city,
          yaw: (-c.lon * Math.PI) / 180,
          pitch: (BlockRevenueGlobeGeo.clamp(c.lat, -60, 60) * Math.PI) / 180,
          zoom: FOCUS_ZOOM,
        }).emit(BlockRevenueGlobeEvents.CitySelected({ city }));
      },
      Replay: () => $.evolve({ t: 0, replaying: true }),
      ReplayTick: () => {
        if (!$.model.replaying) {
          return $.model;
        }
        const next = $.model.t + REPLAY_STEP_MIN;
        const { now } = $.props;
        return next >= now ? $.evolve({ t: now, replaying: false }) : $.evolve({ t: next });
      },
      Seek: ({ to }) =>
        $.evolve({
          t: BlockRevenueGlobeGeo.clamp(Math.round(to), 0, $.props.now),
          replaying: false,
        }),
      ToggleSpin: () => $.evolve({ spin: !$.model.spin }),
      Retried: () => $.emit(BlockRevenueGlobeEvents.RetryAsked()),
      Turned: ({ dyaw, dpitch }) =>
        $.evolve({
          yaw: $.model.yaw + dyaw,
          pitch: BlockRevenueGlobeGeo.clamp($.model.pitch + dpitch, -1.25, 1.25),
        }),
      Zoom: ({ dir }) =>
        $.evolve({
          zoom: BlockRevenueGlobeGeo.clamp($.model.zoom * (dir === 'in' ? 1.3 : 1 / 1.3), 0.8, 3),
        }),
      Reset: () =>
        $.evolve({
          city: '',
          yaw: GLOBE_HOME.yaw,
          pitch: GLOBE_HOME.pitch,
          zoom: GLOBE_HOME.zoom,
        }),
    }),
  subscriptions: definition.subscriptions(({ model }) => [
    AgentKit.beatSubscription(
      'block-revenue-globe-replay',
      model.replaying,
      [model.t],
      REPLAY_TICK_MS,
      Message.ReplayTick(),
    ),
  ]),
};

export type GlobeScene = {
  readonly cx: number;
  readonly cy: number;
  readonly radius: number;
  readonly dots: ReadonlyArray<{ readonly x: number; readonly y: number; readonly alpha: number }>;
  readonly arcs: ReadonlyArray<{ readonly d: string; readonly slot: number }>;
  readonly cities: ReadonlyArray<{
    readonly id: string;
    readonly name: string;
    readonly x: number;
    readonly y: number;
    readonly r: number;
    readonly slot: number;
    readonly chosen: boolean;
    readonly dim: boolean;
  }>;
  readonly hq: { readonly x: number; readonly y: number } | null;
};

export function buildGlobeScene(
  props: Props,
  model: Model,
  width: number,
  height: number,
): GlobeScene {
  const globe = globeFor(props);
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) * 0.44 * model.zoom;
  const proj = (p: readonly [number, number, number], lift = 1) => {
    const [rx, ry, rz] = BlockRevenueGlobeGeo.rotate(
      p[0] * lift,
      p[1] * lift,
      p[2] * lift,
      model.yaw,
      model.pitch,
    );
    return { x: cx + rx * radius, y: cy - ry * radius, z: rz };
  };

  const dots: { readonly x: number; readonly y: number; readonly alpha: number }[] = [];
  for (const d of BlockRevenueGlobeGeo.LAND_DOTS) {
    const [rx, ry, rz] = BlockRevenueGlobeGeo.rotate(d[0], d[1], d[2], model.yaw, model.pitch);
    if (rz <= 0.03) {
      continue;
    }
    dots.push({
      x: cx + rx * radius,
      y: cy - ry * radius,
      alpha: Number((0.16 + 0.62 * rz ** 0.7).toFixed(2)),
    });
  }

  const totals = globe.tally(model.t);
  const most = Math.max(1, ...totals.byCity.map((c) => c.revenue));

  const recentPayments = globe.payments
    .filter((p) => p.at <= model.t && p.at > model.t - 90)
    .slice(-8);
  const arcs: { readonly d: string; readonly slot: number }[] = [];
  for (const p of recentPayments) {
    const c = props.cities[p.city];
    if (c === undefined) {
      continue;
    }
    const from = BlockRevenueGlobeGeo.unit(c.lon, c.lat);
    const pts: string[] = [];
    for (let k = 0; k <= 12; k++) {
      const s = k / 12;
      const pt = proj(
        BlockRevenueGlobeGeo.slerp(from, globe.hqUnit, s),
        1 + 0.16 * Math.sin(Math.PI * s),
      );
      if (pt.z > 0) {
        pts.push(`${pt.x.toFixed(1)},${pt.y.toFixed(1)}`);
      }
    }
    if (pts.length > 1) {
      arcs.push({ d: `M ${pts.join(' L ')}`, slot: globe.slotOf(c.region) });
    }
  }

  const cityDots: GlobeScene['cities'][number][] = [];
  for (const [i, c] of props.cities.entries()) {
    const p = proj(BlockRevenueGlobeGeo.unit(c.lon, c.lat));
    if (p.z <= 0.04) {
      continue;
    }
    const rev = totals.byCity[i]?.revenue ?? 0;
    const r = 2.6 + 2.6 * Math.sqrt(rev / most);
    const chosen = model.city === c.id;
    cityDots.push({
      id: c.id,
      name: c.name,
      x: p.x,
      y: p.y,
      r,
      slot: globe.slotOf(c.region),
      chosen,
      dim: model.city !== '' && !chosen,
    });
  }

  const hqProj = proj(globe.hqUnit);
  return {
    cx,
    cy,
    radius,
    dots,
    arcs,
    cities: cityDots,
    hq: hqProj.z > 0 ? { x: hqProj.x, y: hqProj.y } : null,
  };
}

/** What `BlockRevenueGlobe(h, options)` hands the component as props. */
export const blockRevenueGlobeProps = <M>(options: BlockRevenueGlobeOptions<M>): Props => ({
  ...(options.className === undefined ? {} : { className: options.className }),
  title: options.title,
  subtitle: options.subtitle ?? '',
  regions: options.regions,
  cities: options.cities,
  payments: options.payments,
  headOffice: options.headOffice,
  now: options.now,
  currency: options.currency,
  ...BlockAnalytics.statusProps(options),
});

/** The options' callbacks, bound to the component's events. */
export const blockRevenueGlobeEmit = <M>(options: BlockRevenueGlobeOptions<M>) => ({
  CitySelected: ({ city }: { readonly city: string }) => options.onCitySelect?.(city),
  RetryAsked: () => options.onRetry?.(),
});

export function blockRevenueGlobeView(props: Props, model: Model) {
  const labels = BlockAnalytics.withLabels(revenueGlobeLabels, props.labels);
  const globe = globeFor(props);
  const money = new Intl.NumberFormat(props.locale, {
    style: 'currency',
    currency: props.currency,
    maximumFractionDigits: 0,
  });
  const fmtMoney = (n: number) => money.format(Math.round(n));
  const fmtCount = BlockAnalytics.count(props.locale);
  const clockFmt = new Intl.DateTimeFormat(props.locale, { hour: '2-digit', minute: '2-digit' });
  const clock = (minutes: number) => {
    const m = ((Math.floor(minutes) % 1440) + 1440) % 1440;
    return clockFmt.format(new Date(2024, 0, 1, Math.floor(m / 60), m % 60));
  };
  const twelveHour = ['h11', 'h12'].includes(clockFmt.resolvedOptions().hourCycle ?? 'h23');
  const hourFmt = new Intl.DateTimeFormat(props.locale, { hour: 'numeric' });
  /** An hour on the axis: `06:00` and `24:00` on a 24-hour clock, `6 AM` on a 12-hour one, so it fits its slot. */
  const axisHour = (hr: number) => {
    if (twelveHour) {
      return hourFmt.format(new Date(2024, 0, 1, hr % 24));
    }
    if (hr < 24) {
      return clock(hr * 60);
    }
    return clockFmt
      .formatToParts(new Date(2024, 0, 1, 0, 0))
      .map((part) => (part.type === 'hour' ? '24' : part.value))
      .join('');
  };
  const { t } = model;
  const totals = globe.tally(t);
  const ranked = props.cities
    .map((c, i) => ({
      c,
      i,
      revenue: totals.byCity[i]?.revenue ?? 0,
      count: totals.byCity[i]?.count ?? 0,
    }))
    .toSorted((a, b) => b.revenue - a.revenue || a.i - b.i);
  const top = ranked.slice(0, 6);
  const topMax = Math.max(1, top[0]?.revenue ?? 1);
  const hours = globe.hourly(t);
  const hourMax = Math.max(1, ...globe.hourly(props.now).sums);
  const chosen = props.cities.findIndex((c) => c.id === model.city);
  const inReplay = model.replaying || t < props.now;
  const chosenStats = totals.byCity[chosen];
  let status = BlockAnalytics.fill(labels.leading, {
    city: top[0]?.c.name ?? '',
    revenue: fmtMoney(totals.revenue),
    time: clock(t),
  });
  if (chosen !== -1 && chosenStats !== undefined) {
    status = BlockAnalytics.fill(labels.selected, {
      city: props.cities[chosen]?.name ?? '',
      revenue: fmtMoney(chosenStats.revenue),
      count: fmtCount(chosenStats.count),
      time: clock(t),
    });
  } else if (totals.count === 0) {
    status = BlockAnalytics.fill(labels.none, { time: clock(t) });
  }
  return {
    labels,
    t,
    totals,
    ranked,
    top,
    topMax,
    hours,
    hourMax,
    inReplay,
    status,
    clock,
    axisHour,
    fmtMoney,
    fmtCount,
    slotOf: globe.slotOf,
    isEmpty: props.cities.length === 0,
  };
}

export const blockRevenueGlobeState = state;
