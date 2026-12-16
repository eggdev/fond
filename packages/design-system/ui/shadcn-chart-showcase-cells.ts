import * as ChartChromeOptions from '@repo/design-system/ui/chart-chrome-options';
import type {
  MiniAxis,
  MiniChartSpec,
  MiniSeries,
} from '@repo/design-system/ui/chart-chrome-options';
import type {
  PieSpec,
  ShadcnShowcaseName,
  ShowcaseCell,
  ShowcaseChart,
} from '@repo/design-system/ui/shadcn-chart-showcase-options';

const [primary, secondary, tertiary, quaternary] = ChartChromeOptions.chartColors;
const months = [
  ['Jan', 186, 80],
  ['Feb', 305, 200],
  ['Mar', 237, 120],
  ['Apr', 73, 190],
  ['May', 209, 130],
  ['Jun', 214, 140],
] as const;
const monthRows = months.map(([month, desktop, mobile]) => ({ month, desktop, mobile }));
const fullMonths = [
  ['January', 186, 80, 40, 20],
  ['February', 305, 200, 90, 35],
  ['March', 237, 120, 60, 25],
  ['April', 73, 190, 80, 30],
  ['May', 209, 130, 50, 15],
  ['June', 214, 140, 70, 28],
] as const;
const deviceRows = fullMonths.map(([month, desktop, mobile, tablet, watch]) => ({
  month,
  desktop,
  mobile,
  tablet,
  watch,
}));
const dayRows = [
  [1, 450, 300],
  [2, 380, 420],
  [3, 520, 120],
  [4, 140, 550],
  [5, 600, 350],
  [6, 480, 400],
].map(([day = 0, running = 0, swimming = 0]) => ({ day, running, swimming }));

const bars =
  (key: string, label: string, color: MiniSeries['color']) =>
  (extra: Partial<MiniSeries> = {}): MiniSeries => ({ key, label, color, kind: 'bar', ...extra });
const desktop = bars('desktop', 'Desktop', primary);
const mobile = bars('mobile', 'Mobile', secondary);
const tablet = bars('tablet', 'Tablet', tertiary);
const watch = bars('watch', 'Watch', quaternary);
const line = (series: MiniSeries, extra: Partial<MiniSeries> = {}): MiniSeries => ({
  ...series,
  kind: 'line',
  curve: 'monotone',
  width: 2,
  ...extra,
});

const none = (size = 0): MiniAxis => ({ hide: true, size });
const labelled: MiniAxis = {
  dataKey: 'month',
  tickLine: false,
  axisLine: false,
  tickMargin: 8,
  size: 30,
  format: (value) => String(value).slice(0, 3),
};
const small = { top: 5, right: 5, bottom: 5, left: 5 };
const padded = { top: 5, right: 12, bottom: 5, left: 12 };

const labels = (id: string, extra: Partial<MiniChartSpec>): MiniChartSpec => ({
  id,
  title: 'Visitors by month',
  width: 360,
  height: 220,
  margin: small,
  data: monthRows,
  x: { dataKey: 'month', tickLine: false, size: 50 },
  y: { size: 50, tickLine: false },
  grid: { horizontal: true },
  series: [],
  ...extra,
});

const legended = (id: string, title: string, extra: Partial<MiniChartSpec>): MiniChartSpec => ({
  id,
  title,
  width: 360,
  height: 170,
  margin: small,
  data: deviceRows,
  x: labelled,
  y: none(),
  grid: { horizontal: true },
  series: [],
  ...extra,
});

const tooltipped = (id: string, title: string, extra: Partial<MiniChartSpec>): MiniChartSpec => ({
  id,
  title,
  width: 360,
  height: 220,
  margin: padded,
  data: dayRows,
  x: { dataKey: 'day', tickLine: false, axisLine: false, tickMargin: 8, size: 30 },
  y: none(),
  grid: { horizontal: true },
  series: [],
  ...extra,
});

const running: MiniSeries = { key: 'running', label: 'Running', color: primary, kind: 'bar' };
const swimming: MiniSeries = { key: 'swimming', label: 'Swimming', color: secondary, kind: 'bar' };

const titled = (
  id: string,
  title: string,
  desc: string | undefined,
  extra: Partial<MiniChartSpec>,
) =>
  labels(id, {
    title,
    ...(desc === undefined ? {} : { desc }),
    x: { dataKey: 'month', tickLine: false, axisLine: false, tickMargin: 8, size: 30 },
    y: none(),
    ...extra,
  });

const cartesian = (spec: MiniChartSpec): ShowcaseChart => ({ kind: 'cartesian', spec });

const browsers: PieSpec = {
  id: 'cstd-c',
  title: 'Visitors by browser',
  desc: 'Share of visitors by browser',
  width: 220,
  height: 220,
  slices: [
    { key: 'chrome', label: 'Chrome', value: 275, color: primary },
    { key: 'safari', label: 'Safari', value: 200, color: secondary },
    { key: 'firefox', label: 'Firefox', value: 187, color: tertiary },
    { key: 'edge', label: 'Edge', value: 173, color: quaternary },
  ],
};

/** The cards of each page, as the source demos lay them out: their data, series, axes, legend and tooltip. */
export const showcaseCells: Readonly<
  globalThis.Record<ShadcnShowcaseName, ReadonlyArray<ShowcaseCell>>
> = {
  'charts-shadcn-axis-label': [
    {
      id: 'csal-a',
      title: 'String label and rotated label',
      chart: cartesian(
        labels('csal-a', {
          title: 'Desktop and mobile visitors by month',
          x: {
            dataKey: 'month',
            tickLine: false,
            tickMargin: 8,
            size: 50,
            label: { text: 'Month', position: 'center' },
          },
          y: {
            size: 50,
            tickLine: false,
            label: { text: 'Visitors', angle: -90, position: 'insideLeft' },
          },
          series: [line(desktop()), line(mobile())],
        }),
      ),
    },
    {
      id: 'csal-b',
      title: 'insideBottom with offset, Label child',
      chart: cartesian(
        labels('csal-b', {
          title: 'Desktop visitors by month',
          x: {
            dataKey: 'month',
            tickLine: false,
            tickMargin: 4,
            size: 50,
            label: { text: 'Month of year', position: 'insideBottom', offset: -2 },
          },
          y: {
            size: 60,
            tickLine: false,
            axisLine: false,
            label: { text: 'Sessions', angle: -90, position: 'left', offset: -2 },
          },
          series: [desktop({ radius: 4 })],
        }),
      ),
    },
    {
      id: 'csal-c',
      title: 'Vertical layout, corner and top positions',
      chart: cartesian(
        labels('csal-c', {
          title: 'Mobile visitors by month',
          layout: 'vertical',
          margin: { top: 20, right: 20, bottom: 5, left: 5 },
          x: { size: 40, label: { text: 'Visitors', position: 'insideBottomRight', offset: 0 } },
          y: {
            dataKey: 'month',
            size: 60,
            tickLine: false,
            label: { text: 'Month', position: 'top', offset: 10 },
          },
          grid: { vertical: true },
          series: [mobile({ radius: 4 })],
        }),
      ),
    },
    {
      id: 'csal-d',
      title: 'Top and right axes, angled label',
      chart: cartesian(
        labels('csal-d', {
          title: 'Desktop visitors by month',
          x: {
            dataKey: 'month',
            orientation: 'top',
            tickLine: false,
            size: 40,
            label: { text: 'Top axis', position: 'insideTop', offset: 0 },
          },
          y: {
            orientation: 'right',
            size: 60,
            tickLine: false,
            label: { text: 'Right axis', angle: 90, position: 'insideRight', offset: 10 },
          },
          series: [line(desktop(), { curve: 'natural', dots: 3 })],
        }),
      ),
    },
  ],
  'charts-shadcn-default-legend': [
    {
      id: 'csl-a',
      title: 'Default legend',
      chart: cartesian(
        legended('csl-a', 'Mobile and desktop visitors, stacked', {
          margin: padded,
          series: [
            { ...mobile(), kind: 'area', curve: 'natural', stackId: 'a', width: 2 },
            { ...desktop(), kind: 'area', curve: 'natural', stackId: 'a', width: 2 },
          ],
        }),
      ),
      legend: {},
    },
    {
      id: 'csl-b',
      title: 'Circle icons, top right, formatter',
      chart: cartesian(
        legended('csl-b', 'Desktop and mobile visitors', {
          series: [
            desktop({ radius: 4 }),
            mobile({ radius: 4 }),
            tablet({ hidden: true, name: 'Tablet (hidden)' }),
          ],
        }),
      ),
      legend: {
        icon: 'circle',
        position: 'top',
        align: 'end',
        format: (name) => name.toUpperCase(),
      },
    },
    {
      id: 'csl-c',
      title: 'Vertical, diamond icons',
      chart: cartesian(
        legended('csl-c', 'Desktop and mobile visitors', {
          margin: padded,
          series: [line(desktop()), line(mobile())],
        }),
      ),
      legend: { icon: 'diamond', position: 'right' },
    },
    {
      id: 'csl-d',
      title: 'Symbol and line icons per series',
      chart: cartesian(
        legended('csl-d', 'Visitors by device, stacked', {
          series: [
            desktop({ stackId: 'a', icon: 'triangle' }),
            mobile({ stackId: 'a', icon: 'cross' }),
            tablet({ stackId: 'a', icon: 'star' }),
            watch({ stackId: 'a', icon: 'wye' }),
          ],
        }),
      ),
      legend: {},
    },
    {
      id: 'csl-e',
      title: 'Click toggles a series, hover dims the others',
      chart: cartesian(
        legended('csl-e', 'Visitors by device', {
          series: [desktop({ radius: 4 }), mobile({ radius: 4 }), tablet({ radius: 4 })],
        }),
      ),
      legend: { interactive: true },
    },
    {
      id: 'csl-f',
      title: 'Custom payload with a legendIcon',
      chart: cartesian(
        legended('csl-f', 'Desktop and mobile visitors', {
          series: [desktop({ radius: 4 }), mobile({ radius: 4 })],
        }),
      ),
      legend: {
        items: [
          { key: 'desktop', name: 'Desktop', color: primary, icon: 'star' },
          { key: 'mobile', name: 'Mobile', color: secondary, icon: 'square' },
        ],
      },
    },
  ],
  'charts-shadcn-default-tooltip': [
    {
      id: 'cstt-a',
      title: 'Default tooltip',
      chart: cartesian(
        tooltipped('cstt-a', 'Running and swimming by day', {
          margin: small,
          series: [
            { ...running, radius: 4 },
            { ...swimming, radius: 4 },
          ],
        }),
      ),
    },
    {
      id: 'cstt-b',
      title: 'Formatters and styles',
      chart: cartesian(
        tooltipped('cstt-b', 'Running and swimming by day in kilometres', {
          series: [line(running), line(swimming)],
        }),
      ),
      tooltip: {
        separator: ' = ',
        label: (label) => `Day ${label}`,
        format: (value, name) => [`${value} km`, name.toUpperCase()],
        compact: true,
      },
    },
  ],
  'charts-shadcn-title-desc': [
    {
      id: 'cstd-a',
      title: 'Title and desc',
      chart: cartesian(
        titled('cstd-a', 'Visitors by month', 'Desktop and mobile visitors for January to June', {
          series: [desktop({ radius: 4 }), mobile({ radius: 4 })],
        }),
      ),
    },
    {
      id: 'cstd-b',
      title: 'Title only',
      chart: cartesian(
        titled('cstd-b', 'Desktop visitors', undefined, {
          margin: padded,
          series: [line(desktop())],
        }),
      ),
    },
    { id: 'cstd-c', title: 'Desc only, pie', chart: { kind: 'pie', spec: browsers } },
  ],
};
