import * as StudioChartsOptions from '@repo/design-system/ui/studio-charts-options';
import type {
  DonutRange,
  PaymentRange,
  donutSpec,
  memberSpec,
  paymentsSpec,
  UpdateOf,
} from '@repo/design-system/ui/studio-charts-options';

function roundedRect(x: number, y: number, w: number, h: number, radius: number): string {
  const r = StudioChartsOptions.r1(Math.min(radius, w / 2, h / 2));
  return `M${StudioChartsOptions.r1(x + r)} ${StudioChartsOptions.r1(y)}H${StudioChartsOptions.r1(x + w - r)}A${r} ${r} 0 0 1 ${StudioChartsOptions.r1(x + w)} ${StudioChartsOptions.r1(y + r)}V${StudioChartsOptions.r1(y + h - r)}A${r} ${r} 0 0 1 ${StudioChartsOptions.r1(x + w - r)} ${StudioChartsOptions.r1(y + h)}H${StudioChartsOptions.r1(x + r)}A${r} ${r} 0 0 1 ${StudioChartsOptions.r1(x)} ${StudioChartsOptions.r1(y + h - r)}V${StudioChartsOptions.r1(y + r)}A${r} ${r} 0 0 1 ${StudioChartsOptions.r1(x + r)} ${StudioChartsOptions.r1(y)}Z`;
}

// Member chart: new members per day as a dot-matrix area

/** The plot's box in view units; the axis labels sit in the left and bottom margins. */
const MEMBER_VIEW = { width: 320, height: 130, left: 30, bottom: 18 } as const;
const memberInner = {
  innerWidth: MEMBER_VIEW.width - MEMBER_VIEW.left,
  innerHeight: MEMBER_VIEW.height - MEMBER_VIEW.bottom,
};
const anchors = ['start', 'middle', 'middle', 'middle', 'end'] as const;
/** The share of the column's depth each tier covers, and how bright its dots are. */
const TIERS = [
  [0, 0.27, 0.7],
  [0.27, 0.44, 0.48],
  [0.44, 0.58, 0.3],
  [0.58, 0.8, 0.14],
  [0.8, 1, 0.05],
] as const;

/** The day a position (in plot units from the plot's left edge) is over. */
export function memberIndexAt(count: number, x: number): number {
  return count < 2
    ? 0
    : StudioChartsOptions.clamp(
        Math.round((x / memberInner.innerWidth) * (count - 1)),
        0,
        count - 1,
      );
}

export function memberScene(input: {
  readonly daily: ReadonlyArray<number>;
  readonly endDate: string;
  readonly days: number;
  readonly hover: number;
}) {
  const { innerWidth: width, innerHeight: height } = memberInner;
  const series = input.daily.slice(-input.days);
  const total = StudioChartsOptions.sum(series);
  const change = StudioChartsOptions.percentChange(
    total,
    StudioChartsOptions.sum(input.daily.slice(-input.days * 2, -input.days)),
  );
  const count = series.length;
  const max = Math.max(1, ...series);
  const top = max / 0.84;
  const yOf = (value: number) => height * (1 - Math.max(0, value) / top);
  const xOf = (i: number) => (count < 2 ? width / 2 : (width * i) / (count - 1));
  const label = (i: number) => StudioChartsOptions.dayLabel(input.endDate, count - 1 - i);
  const pitch = 3;
  const dots = [{ opacity: 1, d: '' }, ...TIERS.map((tier) => ({ opacity: tier[2], d: '' }))];
  for (let c = 0; c < Math.floor(width / pitch); c++) {
    const x = c * pitch + 1;
    const y = yOf(StudioChartsOptions.smooth(series, x / Math.max(1, width - 1)));
    const depth = height - y - 3;
    if (depth < 1) {
      continue;
    }
    const top0 = dots[0];
    if (top0) {
      top0.d += `M${x} ${StudioChartsOptions.r1(y)}V${StudioChartsOptions.r1(y + 2)}`;
    }
    for (const [tier, [from, to]] of TIERS.entries()) {
      const [y0, y1] = [y + 3 + from * depth, y + 3 + to * depth];
      const target = dots[tier + 1];
      if (target && y1 - y0 >= 1) {
        target.d += `M${x} ${StudioChartsOptions.r1(y0)}V${StudioChartsOptions.r1(y1)}`;
      }
    }
  }
  const hovered = input.hover >= 0 && input.hover < count;
  const value = hovered ? (series[input.hover] ?? 0) : 0;
  return {
    ...MEMBER_VIEW,
    ...memberInner,
    count,
    total,
    change,
    dots,
    ticks: [max, Math.round((max * 2) / 3), Math.round(max / 3), 0].map((tick) => ({
      y: yOf(tick),
      label: String(tick),
    })),
    grid: [max, (max * 2) / 3, max / 3].map(yOf),
    xLabels: [0, 1, 2, 3, 4].map((k) => {
      const i = Math.floor((k * (count - 1)) / 4 + 0.5);
      return {
        x: xOf(i),
        label: label(i),
        anchor: anchors[k] ?? 'middle',
      };
    }),
    columns: series.map((_, i) => {
      const step = count < 2 ? width : width / (count - 1);
      return { index: i, x: Math.max(0, xOf(i) - step / 2), width: step };
    }),
    range: `${label(0)} – ${label(count - 1)}`,
    big: hovered ? value : total,
    trailing: hovered ? label(input.hover) : `${change >= 0 ? '↑' : '↓'} ${Math.abs(change)}%`,
    hover: hovered
      ? { index: input.hover, x: xOf(input.hover), y: yOf(value), date: label(input.hover), value }
      : null,
    /** One row per day, for a table or a spoken value. */
    rows: series.map((v, i) => ({ date: label(i), value: v })),
  };
}
export type MemberScene = ReturnType<typeof memberScene>;

// Payments chart: stacked dot-matrix bars per branch

export const PAYMENTS_VIEW = { width: 320, height: 200, left: 38, top: 6, bottom: 2 } as const;
const paymentsInner = {
  innerWidth: PAYMENTS_VIEW.width - PAYMENTS_VIEW.left,
  innerHeight: PAYMENTS_VIEW.height - PAYMENTS_VIEW.top - PAYMENTS_VIEW.bottom,
};

export function paymentsScene(input: {
  readonly range: PaymentRange;
  readonly methods: ReadonlyArray<{ readonly label: string; readonly color: string }>;
  readonly litMethod: number;
  readonly litBranch: number;
}) {
  const { innerWidth: width, innerHeight: height } = paymentsInner;
  const { branches } = input.range;
  const totals = branches.map((branch) => StudioChartsOptions.sum(branch.amounts));
  const top = StudioChartsOptions.niceMax(Math.max(1, ...totals) * 1.25);
  const slot = width / Math.max(1, branches.length);
  const barWidth = Math.min(44, slot * 0.5);
  const lit = input.litMethod >= 0 || input.litBranch >= 0;
  const segments = branches.flatMap((branch, b) => {
    let base = height;
    return branch.amounts.map((amount, m) => {
      const h = (amount / top) * height;
      const seg = {
        key: `${b}-${m}`,
        branch: b,
        method: m,
        x: slot * b + (slot - barWidth) / 2,
        y: base - h + (m === 0 ? 0 : 2),
        w: barWidth,
        h: Math.max(0, h - (m === 0 ? 0 : 2)),
        color: input.methods[m]?.color ?? StudioChartsOptions.paletteColor(m),
        amount,
        title: `${branch.label} · ${input.methods[m]?.label ?? ''}`,
        dim:
          lit &&
          ((input.litMethod >= 0 && m !== input.litMethod) ||
            (input.litBranch >= 0 && b !== input.litBranch)),
        fillD: '',
        dotsD: '',
      };
      base -= h;
      const cols = Math.max(1, Math.floor(seg.w / 4));
      seg.fillD = seg.h < 1 ? '' : roundedRect(seg.x, seg.y, seg.w, seg.h, 4);
      for (let c = 0; c < cols && seg.h >= 2; c++) {
        const x = seg.x + 2 + c * 4;
        const lift = StudioChartsOptions.noise(c + b * 31, m * 17) * 2;
        seg.dotsD += `M${StudioChartsOptions.r1(x)} ${StudioChartsOptions.r1(seg.y + seg.h - 1)}V${StudioChartsOptions.r1(seg.y + 1 + lift)}`;
      }
      return seg;
    });
  });
  return {
    ...PAYMENTS_VIEW,
    ...paymentsInner,
    max: top,
    total: StudioChartsOptions.sum(totals),
    ticks: [0, 1, 2, 3, 4].map((k) => ({
      y: (k * height) / 4,
      label: StudioChartsOptions.formatMoneyShort(top * (1 - k / 4)),
    })),
    segments,
    branches: branches.map((branch) => branch.label),
  };
}
export type PaymentsScene = ReturnType<typeof paymentsScene>;

/** The segment at (x, y) in plot units, if any. */
export function segmentAt(scene: PaymentsScene, x: number, y: number) {
  return scene.segments.find(
    (seg) => x >= seg.x && x <= seg.x + seg.w && y >= seg.y && y <= seg.y + seg.h && seg.h > 0,
  );
}

// Plan donut: a ring of dotted arcs

const DONUT = { size: 100, outer: 42, inner: 28 } as const;
export const DONUT_SIZE = DONUT.size;
const point = (radius: number, angle: number) =>
  `${StudioChartsOptions.r1(DONUT.size / 2 + radius * Math.sin(angle))} ${StudioChartsOptions.r1(DONUT.size / 2 - radius * Math.cos(angle))}`;
/** Arcs of at most half a turn, so the large-arc flag is never needed. */
const halves = (from: number, to: number) =>
  to - from > Math.PI
    ? [[from, (from + to) / 2] as const, [(from + to) / 2, to] as const]
    : [[from, to] as const];

/** Which slice the point (fractions of the square) is over, or -1. */
export function sliceAt(fx: number, fy: number, values: ReadonlyArray<number>): number {
  const dx = fx - 0.5;
  const dy = fy - 0.5;
  const radius = Math.hypot(dx, dy) * DONUT.size;
  const total = StudioChartsOptions.sum(values);
  if (radius < DONUT.inner - 3 || radius > DONUT.outer + 3 || total <= 0) {
    return -1;
  }
  const angle = (Math.atan2(dx, -dy) + Math.PI * 2) % (Math.PI * 2);
  let end = 0;
  const found = values.findIndex((value) => {
    end += (value / total) * Math.PI * 2;
    return angle < end;
  });
  return found === -1 ? values.length - 1 : found;
}

export function donutScene(input: { readonly range: DonutRange; readonly lit: number }) {
  const values = input.range.items.map((item) => item.value);
  const total = StudioChartsOptions.sum(values);
  let from = 0;
  const slices = input.range.items.map((item, index) => {
    const span = total > 0 ? (item.value / total) * Math.PI * 2 : 0;
    const [a0, a1] = [from, from + span];
    from = a1;
    const gap = span > 0.12 ? 0.014 : 0;
    const isLit = input.lit === index;
    const dim = input.lit >= 0 && !isLit;
    const rings = globalThis.Array.from({ length: 6 }, (_, k) => {
      const radius = DONUT.inner + 1.4 + k * 2.4;
      const d = halves(a0 + gap, a1 - gap)
        .map(
          ([s, e]) =>
            `M${point(radius, s)}A${StudioChartsOptions.r1(radius)} ${StudioChartsOptions.r1(radius)} 0 0 1 ${point(radius, e)}`,
        )
        .join('');
      return {
        key: `${index}-${k}`,
        d,
        opacity: (dim ? 0.3 : 1) * (isLit ? 1 : 0.6 + 0.4 * StudioChartsOptions.noise(index, k)),
      };
    });
    const sector = halves(a0, a1)
      .map(
        ([s, e]) =>
          `M${point(DONUT.outer, s)}A${DONUT.outer} ${DONUT.outer} 0 0 1 ${point(DONUT.outer, e)}L${point(DONUT.inner, e)}A${DONUT.inner} ${DONUT.inner} 0 0 0 ${point(DONUT.inner, s)}Z`,
      )
      .join('');
    return {
      index,
      label: item.label,
      value: item.value,
      color: StudioChartsOptions.paletteColor(index),
      rings: span > 0 ? rings : [],
      sector: span > 0 ? sector : '',
      lit: isLit,
      dim,
      share: total > 0 ? Math.round((item.value / total) * 100) : 0,
    };
  });
  return { total, slices, dot: 1.8, gapDash: 1.4 };
}
export type DonutScene = ReturnType<typeof donutScene>;

// State: the handlers both hosts share; native answers `Touched` and, for the plots it measures, `Located`
type Of<M extends { readonly _tag: string }, T extends M['_tag']> = Extract<
  M,
  { readonly _tag: T }
>;
type MemberUpdate = UpdateOf<typeof memberSpec>;
type MemberMsg = typeof memberSpec.message.Type;
type PaymentsUpdate = UpdateOf<typeof paymentsSpec>;
type PaymentsMsg = typeof paymentsSpec.message.Type;
type DonutUpdate = UpdateOf<typeof donutSpec>;
type DonutMsg = typeof donutSpec.message.Type;
const memberCount = ($: MemberUpdate) => Math.min($.model.days, $.props.daily.length);

export const memberState = {
  init: ($: { readonly props: typeof memberSpec.props.Type }) => ({
    days: $.props.defaultRange,
    hover: -1,
    width: MEMBER_VIEW.width,
    height: MEMBER_VIEW.height,
  }),
  update: {
    Picked: ($: MemberUpdate, m: Of<MemberMsg, 'Picked'>) =>
      m.days === $.model.days
        ? $.model
        : $.evolve({ days: m.days, hover: -1 }).emit(
            StudioChartsOptions.MemberEvents.RangeChanged({ days: m.days }),
          ),
    Hovered: ($: MemberUpdate, m: Of<MemberMsg, 'Hovered'>) =>
      $.evolve({ hover: m.index >= 0 && m.index < memberCount($) ? m.index : -1 }),
    Stepped: ($: MemberUpdate, m: Of<MemberMsg, 'Stepped'>) => {
      const last = memberCount($) - 1;
      let from = $.model.hover;
      if (from === -1) {
        from = m.delta > 0 ? -1 : last + 1;
      }
      return $.evolve({ hover: StudioChartsOptions.clamp(from + m.delta, 0, last) });
    },
    Resized: ($: MemberUpdate, m: Of<MemberMsg, 'Resized'>) =>
      $.evolve({ width: m.width, height: m.height }),
    Located: ($: MemberUpdate, m: Of<MemberMsg, 'Located'>) =>
      $.evolve({
        hover: memberIndexAt(memberCount($), m.x * MEMBER_VIEW.width - MEMBER_VIEW.left),
      }),
    Touched: ($: MemberUpdate) => $.model,
  },
};

/** The pins after the method and branch are pressed: each is kept, or let go when it already is. */
export function paymentsPins(model: PaymentsUpdate['model'], method: number, branch: number) {
  const same =
    (method === -1 || model.pinMethod === method) && (branch === -1 || model.pinBranch === branch);
  const pin = (next: number, current: number) => {
    if (next === -1) {
      return current;
    }
    return same ? -1 : next;
  };
  return { pinMethod: pin(method, model.pinMethod), pinBranch: pin(branch, model.pinBranch) };
}

export const paymentsState = {
  init: ($: { readonly props: typeof paymentsSpec.props.Type }) => ({
    range: $.props.defaultRange,
    hoverMethod: -1,
    hoverBranch: -1,
    pinMethod: -1,
    pinBranch: -1,
    width: PAYMENTS_VIEW.width,
    height: PAYMENTS_VIEW.height,
  }),
  update: {
    Picked: ($: PaymentsUpdate, m: Of<PaymentsMsg, 'Picked'>) =>
      m.range === $.model.range
        ? $.model
        : $.evolve({ range: m.range, hoverMethod: -1, hoverBranch: -1 }).emit(
            StudioChartsOptions.PaymentsEvents.RangeChanged({ range: m.range }),
          ),
    Hovered: ($: PaymentsUpdate, m: Of<PaymentsMsg, 'Hovered'>) =>
      $.evolve({ hoverMethod: m.method, hoverBranch: m.branch }),
    Pinned: ($: PaymentsUpdate, m: Of<PaymentsMsg, 'Pinned'>) => {
      const pins = paymentsPins($.model, m.method, m.branch);
      return $.evolve(pins).emit(
        StudioChartsOptions.PaymentsEvents.SelectionChanged({
          method: pins.pinMethod,
          branch: pins.pinBranch,
        }),
      );
    },
    Resized: ($: PaymentsUpdate, m: Of<PaymentsMsg, 'Resized'>) =>
      $.evolve({ width: m.width, height: m.height }),
    Located: ($: PaymentsUpdate) => $.model,
    Touched: ($: PaymentsUpdate) => $.model,
  },
};

export const donutState = {
  init: ($: { readonly props: typeof donutSpec.props.Type }) => ({
    range: $.props.defaultRange,
    hover: -1,
    pin: -1,
    width: DONUT_SIZE,
    height: DONUT_SIZE,
  }),
  update: {
    Picked: ($: DonutUpdate, m: Of<DonutMsg, 'Picked'>) =>
      m.range === $.model.range
        ? $.model
        : $.evolve({ range: m.range, hover: -1 }).emit(
            StudioChartsOptions.DonutEvents.RangeChanged({ range: m.range }),
          ),
    Hovered: ($: DonutUpdate, m: Of<DonutMsg, 'Hovered'>) => $.evolve({ hover: m.index }),
    Pinned: ($: DonutUpdate, m: Of<DonutMsg, 'Pinned'>) => {
      const pin = $.model.pin === m.index ? -1 : m.index;
      return $.evolve({ pin }).emit(
        StudioChartsOptions.DonutEvents.SelectionChanged({ index: pin }),
      );
    },
    Resized: ($: DonutUpdate, m: Of<DonutMsg, 'Resized'>) =>
      $.evolve({ width: m.width, height: m.height }),
    Located: ($: DonutUpdate) => $.model,
    Touched: ($: DonutUpdate) => $.model,
  },
};
