import * as ChartMotion from '@repo/design-system/ui/chart-motion';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const pieChartNames = [
  'chart-pie',
  'chart-pie-simple',
  'chart-pie-donut-active',
  'chart-pie-donut-text',
  'chart-pie-interactive',
  'chart-pie-label',
  'chart-pie-label-custom',
  'chart-pie-label-list',
  'chart-pie-legend',
  'chart-pie-separator-none',
  'chart-pie-stacked',
] as const;
export type PieChartName = (typeof pieChartNames)[number];

const titles: globalThis.Record<PieChartName, string> = {
  'chart-pie': 'Pie Chart',
  'chart-pie-simple': 'Pie Chart',
  'chart-pie-donut-active': 'Pie Chart - Donut Active',
  'chart-pie-donut-text': 'Pie Chart - Donut with Text',
  'chart-pie-interactive': 'Pie Chart - Interactive',
  'chart-pie-label': 'Pie Chart - Label',
  'chart-pie-label-custom': 'Pie Chart - Custom Label',
  'chart-pie-label-list': 'Pie Chart - Label List',
  'chart-pie-legend': 'Pie Chart - Legend',
  'chart-pie-separator-none': 'Pie Chart - Separator None',
  'chart-pie-stacked': 'Pie Chart - Stacked',
};
const traffic = [
  {
    browser: 'Chrome',
    visitors: 275,
    donut: 275,
    month: 'January',
    desktop: 186,
    mobile: 80,
    color: '#5e6ad2',
  },
  {
    browser: 'Safari',
    visitors: 200,
    donut: 200,
    month: 'February',
    desktop: 305,
    mobile: 200,
    color: '#4851ad',
  },
  {
    browser: 'Firefox',
    visitors: 187,
    donut: 287,
    month: 'March',
    desktop: 237,
    mobile: 120,
    color: '#33388a',
  },
  {
    browser: 'Edge',
    visitors: 173,
    donut: 173,
    month: 'April',
    desktop: 173,
    mobile: 190,
    color: '#1f2168',
  },
  {
    browser: 'Other',
    visitors: 90,
    donut: 190,
    month: 'May',
    desktop: 209,
    mobile: 130,
    color: '#0e0947',
  },
] as const;
export const monthOptions = traffic.map((row) => ({
  label: row.month,
  value: row.month.toLowerCase(),
  color: row.color,
}));
export const monthOption = (month: string) =>
  monthOptions.find((item) => item.value === month) ?? {
    label: traffic[0].month,
    value: 'january',
    color: traffic[0].color,
  };
const labelModes: Partial<globalThis.Record<PieChartName, 'custom' | 'inside' | 'line'>> = {
  'chart-pie-label': 'line',
  'chart-pie-label-custom': 'custom',
  'chart-pie-label-list': 'inside',
};
const centerTotal = traffic.reduce((sum, row) => sum + row.donut, 0);
const PieModel = Schema.Struct({
  elapsed: Schema.Number,
  hover: Schema.Int,
  month: Schema.String,
  open: Schema.Boolean,
});
export const pieMessages = {
  Frame: { elapsed: Schema.Number },
  Focus: { index: Schema.Int },
  Select: { month: Schema.String },
  Open: { open: Schema.Boolean },
} as const;
export const PieMessage = UiSchema.TaggedEnum(pieMessages);
export const pieSpec = {
  name: 'DesignSystemPieChart',
  props: Schema.Struct({ name: Schema.Literals(pieChartNames) }),
  model: PieModel,
  message: PieMessage,
};
type Model = typeof PieModel.Type;
export const pieBehavior = {
  init: (): Model => ({ elapsed: 0, hover: -1, month: 'january', open: false }),
  update: {
    Frame: ({ model }: { model: Model }, { elapsed }: { elapsed: number }) => ({
      ...model,
      elapsed,
    }),
    Focus: ({ model }: { model: Model }, { index }: { index: number }) => ({
      ...model,
      hover: index,
    }),
    Select: ({ model }: { model: Model }, { month }: { month: string }) => ({
      ...model,
      month,
      open: false,
      hover: -1,
    }),
    Open: ({ model }: { model: Model }, { open }: { open: boolean }) => ({
      ...model,
      open,
      hover: -1,
    }),
  },
  subscriptions: ({ model }: { model: Model }) => [
    model.elapsed < 1900 && ChartMotion.chartFrames((elapsed) => PieMessage.Frame({ elapsed })),
  ],
};

type Point = {
  readonly x: number;
  readonly y: number;
};
function polar(center: Point, radius: number, angle: number): Point {
  const radians = (-angle * Math.PI) / 180;
  return { x: center.x + Math.cos(radians) * radius, y: center.y + Math.sin(radians) * radius };
}
function sectorPath(center: Point, inner: number, outer: number, from: number, to: number) {
  const end = Math.min(to, from + 359.999);
  const point = (radius: number, angle: number) => {
    const { x, y } = polar(center, radius, angle);
    return `${x},${y}`;
  };
  const large = Number(end - from > 180);
  const outerArc = `M ${point(outer, from)} A ${outer},${outer},0,${large},0,${point(outer, end)}`;
  return inner > 0
    ? `${outerArc} L ${point(inner, end)} A ${inner},${inner},0,${large},1,${point(inner, from)} Z`
    : `${outerArc} L ${center.x},${center.y} Z`;
}

export function pieScene(name: PieChartName, model: Model) {
  const interactive = name === 'chart-pie-interactive';
  const legend = name === 'chart-pie-legend';
  const stacked = name === 'chart-pie-stacked';
  const donutText = name === 'chart-pie-donut-text';
  const active = name === 'chart-pie-donut-active';
  const donut = active || interactive || donutText || name === 'chart-pie';
  const size = interactive || legend ? 300 : 250;
  const center = { x: size / 2, y: legend ? 124 : size / 2 };
  const radius = (center.y - 5) * 0.8;
  const monthIndex = Math.max(
    0,
    monthOptions.findIndex((item) => item.value === model.month),
  );
  let selected = -1;
  if (active || interactive) {
    selected = monthIndex;
  }
  const progress = ChartMotion.chartEase((model.elapsed - 400) / 1500);
  function ring(
    key: 'desktop' | 'mobile' | 'donut' | 'visitors',
    inner: number,
    outer: number,
    series: string,
  ) {
    const total = traffic.reduce((sum, row) => sum + row[key], 0);
    let angle = 0;
    return traffic.map((row, i) => {
      const value = row[key];
      const start = angle;
      angle += (value / total) * 360;
      const mid = (start + angle) / 2;
      const from = start * progress;
      const to = angle * progress;
      const d = sectorPath(center, inner, outer + (i === selected ? 10 : 0), from, to);
      const extra =
        interactive && i === selected
          ? sectorPath(center, outer + 12, outer + 25, from, to)
          : undefined;
      return {
        name: interactive || stacked ? row.month : row.browser,
        value,
        series,
        color: row.color,
        d,
        extra,
        start,
        end: angle,
        inner,
        outer,
        anchor: polar(center, (inner + outer) / 2, mid),
        edge: polar(center, outer, mid),
        tip: polar(center, outer + 20, mid),
      };
    });
  }
  let key: 'desktop' | 'donut' | 'visitors' = 'visitors';
  let centerValue: number | undefined;
  if (interactive) {
    key = 'desktop';
    centerValue = traffic[monthIndex]?.desktop;
  } else if (donutText) {
    key = 'donut';
    centerValue = centerTotal;
  }
  const sectors = stacked
    ? [...ring('desktop', 0, 60, 'Desktop'), ...ring('mobile', 70, 90, 'Mobile')]
    : ring(key, donut ? 60 : 0, radius, 'Visitors');
  const focused = legend ? undefined : sectors[model.hover];
  return {
    name,
    title: titles[name],
    interactive,
    legend,
    stacked,
    size,
    center,
    sectors,
    focused,
    centerValue,
    footer: !interactive && !legend,
    trendIcon: name !== 'chart-pie',
    labelsVisible: model.elapsed >= 1900,
    labelMode: labelModes[name],
  } as const;
}
export type PieScene = ReturnType<typeof pieScene>;
export function pieDemos<T>(render: (name: PieChartName) => T) {
  return {
    'chart-pie': () => render('chart-pie'),
    'chart-pie-simple': () => render('chart-pie-simple'),
    'chart-pie-donut-active': () => render('chart-pie-donut-active'),
    'chart-pie-donut-text': () => render('chart-pie-donut-text'),
    'chart-pie-interactive': () => render('chart-pie-interactive'),
    'chart-pie-label': () => render('chart-pie-label'),
    'chart-pie-label-custom': () => render('chart-pie-label-custom'),
    'chart-pie-label-list': () => render('chart-pie-label-list'),
    'chart-pie-legend': () => render('chart-pie-legend'),
    'chart-pie-separator-none': () => render('chart-pie-separator-none'),
    'chart-pie-stacked': () => render('chart-pie-stacked'),
  } satisfies globalThis.Record<PieChartName, () => T>;
}

export const pieDescription = 'January - June 2024';
export const pieTrend = 'Trending up by 5.2% this month';
export const pieNote = 'Showing total visitors for the last 6 months';

export function pieTooltip(scene: PieScene) {
  const s = scene.focused;
  if (!s) {
    return;
  }
  let label: string = s.name;
  if (scene.labelMode === 'custom') {
    label = s.name.toLowerCase();
  }
  if (scene.labelMode === 'inside') {
    label = String(scene.sectors.indexOf(s));
  }
  const width = 75 + label.length * 7;
  return {
    label,
    value: s.value,
    color: s.color,
    heading: scene.stacked ? 'Visitors' : undefined,
    right: s.anchor.x + 10 + width > scene.size - 5,
    bottom: s.anchor.y + 10 + (scene.stacked ? 56 : 34) > scene.size - 5,
    x: s.anchor.x,
    y: s.anchor.y,
  };
}

export function pieHit(scene: PieScene, x: number, y: number) {
  const dx = x - scene.center.x;
  const dy = y - scene.center.y;
  const radius = Math.hypot(dx, dy);
  const angle = ((Math.atan2(-dy, dx) * 180) / Math.PI + 360) % 360;
  return scene.sectors.findIndex(
    (s) => radius >= s.inner && radius <= s.outer && angle >= s.start && angle <= s.end,
  );
}

export function labelAnchor(inside: boolean, x: number, cx: number) {
  if (inside) {
    return 'middle';
  }
  return x > cx ? 'start' : 'end';
}
