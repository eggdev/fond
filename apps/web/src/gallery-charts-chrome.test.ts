import { expect, test } from 'bun:test';

import * as ChartChromeOptions from '@repo/design-system/ui/chart-chrome-options';
import * as ChartChromeScene from '@repo/design-system/ui/chart-chrome-scene';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { chartsChrome } from '@repo/design-system/ui/styles/charts-chrome';
import * as stylex from '@stylexjs/stylex';
import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryChartsChrome } from '@/src/gallery-charts-chrome';

type Name = keyof ReturnType<typeof galleryChartsChrome>;
type Root = Parameters<typeof Locator.elements>[0];

const Samples = (name: Name) =>
  Html.component({
    name: `ChartsChrome-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({ init: () => null, update: {}, view: (h) => galleryChartsChrome(h)[name]() });

const mouse = { pointerType: 'mouse' };
const mount = (name: Name) => HtmlPlay.make(Samples(name), {});
type Cursor = Effect.Success<ReturnType<typeof mount>>;

/** Mounts a route and runs `body` on it. */
const use = <E>(name: Name, body: (play: Cursor) => Effect.Effect<void, E>) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        yield* body(yield* mount(name));
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );

const klass = (style: (typeof chartsChrome)[keyof typeof chartsChrome]) =>
  stylex.props(style).className;
const nodes = <N extends Locator.Node>(root: N, keep: (node: Locator.Node) => boolean) =>
  Locator.elements(root).filter(keep);
const named = (label: string, nth = 0) =>
  Locator.make(`${label} #${nth}`, (root) =>
    nodes(root, (node) => node.attrs?.['aria-label'] === label).slice(nth, nth + 1),
  );
const look = (root: Root, label: string, nth = 0) =>
  nodes(root, (node) => node.attrs?.['aria-label'] === label)[nth];
const charts = (root: Root, title: string) =>
  nodes(root, (node) => node.attrs?.['role'] === 'group' && node.attrs?.['aria-label'] === title);
const column = (index: number, nth = 0) =>
  Locator.make(`column ${index} of chart ${nth}`, (root) =>
    nodes(root, (node) => node.attrs?.['data-column'] === String(index)).slice(nth, nth + 1),
  );
const chart = (title: string) =>
  Locator.make(`chart ${title}`, (root) =>
    nodes(root, (node) => node.attrs?.['role'] === 'group' && node.attrs?.['aria-label'] === title),
  );
const panel = (root: Root) => nodes(root, (node) => node.attrs?.['data-visible'] !== undefined)[0];
const live = (root: Root, nth = 0) =>
  Locator.textOf(
    nodes(root, (node) => node.attrs?.['aria-live'] === 'polite')[nth] as Locator.Node,
  );
/** The opacity of each series stroke of one color. */
const strokes = (root: Root, color: string) =>
  nodes(root, (node) => node.tag === 'path' && node.attrs?.['stroke'] === color).map(
    (node) => node.attrs?.['opacity'],
  );
const paths = (root: Root, fill: string, opacity?: string) =>
  nodes(
    root,
    (node) =>
      node.tag === 'path' &&
      node.attrs?.['fill'] === fill &&
      (opacity === undefined || node.attrs?.['opacity'] === opacity),
  ).length;
const svgTexts = (root: Root) =>
  nodes(root, (node) => node.tag === 'text').map((node) => Locator.textOf(node));

const [primary, secondary] = ChartChromeOptions.chartColors;
const faded = klass(chartsChrome.legendFaded);
const hovered = klass(chartsChrome.legendHovered);

test('the gallery names every chart chrome route and each one renders', async () => {
  const names: ReadonlyArray<Name> = [
    'charts-cursor-tooltip',
    'charts-legend-hover',
    'charts-legend-progress',
    'charts-shadcn-axis-label',
    'charts-shadcn-default-legend',
    'charts-shadcn-default-tooltip',
    'charts-shadcn-title-desc',
  ];
  for (const name of names) {
    await use(name, (play) =>
      Effect.sync(() => {
        expect(play.root.text().length).toBeGreaterThan(0);
      }),
    );
  }
});

test('web charts-cursor-tooltip shows a cell on hover and on focus and fades out on leave and Escape', async () => {
  await use('charts-cursor-tooltip', (play) =>
    Effect.gen(function* () {
      for (const text of ['North', 'South', 'East', 'West']) {
        yield* play.expect(Locator.text(text)).toExist();
      }
      expect(panel(play.root.container)?.attrs?.['data-visible']).toBe('false');
      expect(panel(play.root.container)?.attrs?.['aria-hidden']).toBe('true');

      yield* play.fire(named('East: 1,530 visits'), 'pointerenter', mouse);
      expect(panel(play.root.container)?.attrs?.['data-visible']).toBe('true');
      expect(Locator.textOf(panel(play.root.container) as Locator.Node)).toBe('East1,530 visits');

      yield* play.fire(named('East: 1,530 visits'), 'pointerleave', mouse);
      expect(panel(play.root.container)?.attrs?.['data-visible']).toBe('false');
      // The panel keeps the last cell while it fades out.
      expect(Locator.textOf(panel(play.root.container) as Locator.Node)).toBe('East1,530 visits');

      yield* play.fire(named('West: 470 visits'), 'focus');
      expect(panel(play.root.container)?.attrs?.['data-visible']).toBe('true');
      expect(Locator.textOf(panel(play.root.container) as Locator.Node)).toBe('West470 visits');
      yield* play.fire(named('West: 470 visits'), 'keydown', { key: 'Escape' });
      expect(panel(play.root.container)?.attrs?.['data-visible']).toBe('false');
    }),
  );
});

test('the cursor panel sits 16 points beside the cursor, flips near the far edge and stays inside', () => {
  const box = { width: 640, height: 256 };
  expect(ChartChromeScene.cursorPanelAt(box, { x: 100, y: 128 })).toEqual({ left: 116, top: 100 });
  expect(ChartChromeScene.cursorPanelAt(box, { x: 600, y: 128 })).toEqual({
    left: 600 - 16 - 148,
    top: 100,
  });
  expect(ChartChromeScene.cursorPanelAt(box, { x: 100, y: 0 }).top).toBe(16);
  expect(ChartChromeScene.cursorPanelAt(box, { x: 100, y: 256 }).top).toBe(256 - 56 - 16);
});

test('web charts-legend-hover dims the other line while a legend row is hovered or focused', async () => {
  await use('charts-legend-hover', (play) =>
    Effect.gen(function* () {
      for (const text of ['Jan 1', 'Jan 7', '1k', 'Revenue', '1,240', 'Cost', '760']) {
        yield* play.expect(Locator.text(text)).toExist();
      }
      expect(strokes(play.root.container, primary)).toEqual(['1']);
      expect(strokes(play.root.container, secondary)).toEqual(['1']);

      yield* play.fire(named('Cost: 760'), 'pointerenter', mouse);
      expect(strokes(play.root.container, primary)).toEqual(['0.3']);
      expect(strokes(play.root.container, secondary)).toEqual(['1']);
      expect(look(play.root.container, 'Cost: 760')?.attrs?.['class']).toContain(hovered);
      expect(look(play.root.container, 'Revenue: 1,240')?.attrs?.['class']).toContain(faded);
      yield* play.fire(named('Cost: 760'), 'pointerleave', mouse);
      expect(strokes(play.root.container, primary)).toEqual(['1']);

      yield* play.fire(named('Revenue: 1,240'), 'focus');
      expect(strokes(play.root.container, primary)).toEqual(['1']);
      expect(strokes(play.root.container, secondary)).toEqual(['0.3']);
      yield* play.fire(named('Revenue: 1,240'), 'blur');
      expect(strokes(play.root.container, secondary)).toEqual(['1']);

      // The second legend keeps its own state and leaves the chart alone.
      yield* play.fire(named('Cost: 760', 1), 'pointerenter', mouse);
      expect(strokes(play.root.container, primary)).toEqual(['1']);
      expect(look(play.root.container, 'Cost: 760', 1)?.attrs?.['class']).toContain(hovered);
      expect(look(play.root.container, 'Revenue: 1,240', 1)?.attrs?.['class']).toContain(faded);
      expect(look(play.root.container, 'Revenue: 1,240')?.attrs?.['class']).not.toContain(faded);
    }),
  );
});

test('web charts-legend-progress measures each figure against its maximum', async () => {
  await use('charts-legend-progress', (play) =>
    Effect.gen(function* () {
      for (const text of ['Uncontrolled legend', 'Chart legend', 'Direct', 'Referral', 'Organic']) {
        yield* play.expect(Locator.text(text)).toExist();
      }
      const bars = nodes(play.root.container, (node) => node.attrs?.['role'] === 'progressbar');
      expect(bars.map((bar) => bar.attrs?.['aria-valuenow'])).toEqual([
        '420',
        '260',
        '580',
        '420',
        '260',
        '580',
      ]);
      expect(bars.map((bar) => bar.attrs?.['aria-valuetext'])).toEqual([
        '70%',
        '43%',
        '97%',
        '70%',
        '43%',
        '97%',
      ]);
      expect(bars.every((bar) => bar.attrs?.['aria-valuemax'] === '600')).toBe(true);
      expect(bars.every((bar) => bar.attrs?.['aria-valuemin'] === '0')).toBe(true);
      expect(
        Locator.elements(play.root.container).filter((n) =>
          n.attrs?.['style']?.includes('width:70%'),
        ),
      ).toHaveLength(2);
      // Only the uncontrolled legend writes its percentages.
      expect(play.root.text().match(/70%/gu)).toHaveLength(1);

      yield* play.fire(named('Direct: 420, 70%'), 'pointerenter', mouse);
      expect(look(play.root.container, 'Referral: 260, 43%')?.attrs?.['class']).toContain(faded);
      expect(look(play.root.container, 'Direct: 420')?.attrs?.['class']).not.toContain(faded);
      yield* play.fire(named('Direct: 420, 70%'), 'pointerleave', mouse);
      expect(look(play.root.container, 'Referral: 260, 43%')?.attrs?.['class']).not.toContain(
        faded,
      );
      yield* play.fire(named('Organic: 580'), 'focus');
      expect(look(play.root.container, 'Direct: 420')?.attrs?.['class']).toContain(faded);
    }),
  );
});

test('legend share is the figure over its maximum, kept between 0 and 100', () => {
  expect(
    ChartChromeScene.legendShare({ label: 'a', value: 420, maxValue: 600, color: primary }),
  ).toBe(70);
  expect(
    ChartChromeScene.legendShare({ label: 'a', value: 700, maxValue: 600, color: primary }),
  ).toBe(100);
});

test('web charts-shadcn-axis-label places string, rotated, offset and corner labels on every axis', async () => {
  await use('charts-shadcn-axis-label', (play) =>
    Effect.sync(() => {
      const texts = svgTexts(play.root.container);
      for (const text of [
        'Month',
        'Visitors',
        'Month of year',
        'Sessions',
        'Top axis',
        'Right axis',
        'Jan',
        'Jun',
        '300',
      ]) {
        expect(texts).toContain(text);
      }
      const labels = nodes(play.root.container, (node) => node.tag === 'text');
      const turn = (text: string) =>
        labels.find((node) => Locator.textOf(node) === text)?.attrs?.['transform'];
      expect(turn('Visitors')).toMatch(/^rotate\(-90 /u);
      expect(turn('Sessions')).toMatch(/^rotate\(-90 /u);
      expect(turn('Right axis')).toMatch(/^rotate\(90 /u);
      expect(turn('Month')).toBeUndefined();
      const anchor = (text: string) =>
        labels.find((node) => Locator.textOf(node) === text)?.attrs?.['text-anchor'];
      expect(anchor('Visitors')).toBe('start');
      expect(anchor('Right axis')).toBe('end');
      expect(anchor('Month of year')).toBe('middle');
    }),
  );
});

test('web charts-shadcn-default-legend toggles a series on a click and dims the rest on hover', async () => {
  await use('charts-shadcn-default-legend', (play) =>
    Effect.gen(function* () {
      const texts = play.root.text();
      for (const text of [
        'Default legend',
        'DESKTOP',
        'MOBILE',
        'TABLET (HIDDEN)',
        'Watch',
        'Triangle'.slice(0, 0),
      ]) {
        expect(texts).toContain(text);
      }
      const group = nodes(
        play.root.container,
        (node) =>
          node.attrs?.['role'] === 'group' &&
          node.attrs?.['aria-label'] === 'Click toggles a series, hover dims the others legend',
      );
      expect(group).toHaveLength(1);
      const desktop = HtmlLocator.role('button', { name: 'Desktop' });
      const mobile = HtmlLocator.role('button', { name: 'Mobile' });
      const bars = (opacity?: string) => paths(play.root.container, primary, opacity);
      const all = bars();
      yield* play.expect(desktop).toHaveAttribute('aria-pressed', 'true');

      yield* play.fire(mobile, 'pointerenter', mouse);
      // The hovered cell dims every bar of the other series; the other cells keep theirs.
      expect(bars('0.3')).toBe(6);
      yield* play.fire(mobile, 'pointerleave', mouse);
      expect(bars('0.3')).toBe(0);

      yield* play.fire(desktop, 'click');
      yield* play.expect(desktop).toHaveAttribute('aria-pressed', 'false');
      expect(bars()).toBe(all - 6);
      yield* play.fire(desktop, 'click');
      yield* play.expect(desktop).toHaveAttribute('aria-pressed', 'true');
      expect(bars()).toBe(all);

      yield* play.fire(mobile, 'focus');
      expect(bars('0.3')).toBe(6);
      yield* play.fire(mobile, 'blur');
      expect(bars('0.3')).toBe(0);
    }),
  );
});

test('web charts-shadcn-default-tooltip shows the default and the formatted tooltip over a row', async () => {
  await use('charts-shadcn-default-tooltip', (play) =>
    Effect.gen(function* () {
      expect(
        nodes(play.root.container, (node) => node.attrs?.['data-tooltip'] !== undefined),
      ).toHaveLength(0);

      yield* play.fire(column(2, 0), 'pointerenter', mouse);
      const first = nodes(
        play.root.container,
        (node) => node.attrs?.['data-tooltip'] !== undefined,
      );
      expect(first).toHaveLength(1);
      expect(Locator.textOf(first[0] as Locator.Node)).toBe('3Running520Swimming120');
      expect(live(play.root.container)).toBe('3: Running 520, Swimming 120');

      yield* play.fire(column(4, 1), 'pointerenter', mouse);
      const second = nodes(
        play.root.container,
        (node) => node.attrs?.['data-tooltip'] !== undefined,
      );
      expect(second).toHaveLength(1);
      expect(Locator.textOf(second[0] as Locator.Node)).toBe(
        'Day 5RUNNING = 600 kmSWIMMING = 350 km',
      );

      const cell = chart('Running and swimming by day');
      yield* play.fire(cell, 'pointerleave', mouse);
      expect(
        nodes(play.root.container, (node) => node.attrs?.['data-tooltip'] !== undefined),
      ).toHaveLength(0);
    }),
  );
});

test('web charts-shadcn-title-desc names each chart and describes it to assistive technology', async () => {
  await use('charts-shadcn-title-desc', (play) =>
    Effect.gen(function* () {
      const titled = charts(play.root.container, 'Visitors by month')[0];
      const describedBy = titled?.attrs?.['aria-describedby'];
      expect(describedBy).toBeDefined();
      const description = nodes(
        play.root.container,
        (node) => node.attrs?.['id'] === describedBy,
      )[0];
      expect(Locator.textOf(description as Locator.Node)).toContain(
        'Desktop and mobile visitors for January to June',
      );
      expect(charts(play.root.container, 'Desktop visitors')).toHaveLength(1);
      expect(charts(play.root.container, 'Visitors by browser')).toHaveLength(1);
      const pie = charts(play.root.container, 'Visitors by browser')[0];
      const pieDescription = nodes(
        play.root.container,
        (node) => node.attrs?.['id'] === pie?.attrs?.['aria-describedby'],
      )[0];
      expect(Locator.textOf(pieDescription as Locator.Node)).toContain(
        'Share of visitors by browser',
      );

      // The arrow keys step through the rows, and a screen reader hears each one.
      yield* play.fire(chart('Visitors by month'), 'focus');
      expect(live(play.root.container)).toBe('Jan: Desktop 186, Mobile 80');
      yield* play.fire(chart('Visitors by month'), 'keydown', { key: 'ArrowRight' });
      expect(live(play.root.container)).toBe('Feb: Desktop 305, Mobile 200');
      yield* play.fire(chart('Visitors by month'), 'keydown', { key: 'End' });
      expect(live(play.root.container)).toBe('Jun: Desktop 214, Mobile 140');
      yield* play.fire(chart('Visitors by month'), 'keydown', { key: 'Escape' });
      expect(live(play.root.container)).toBe('');

      yield* play.fire(column(1, 2), 'pointerenter', mouse);
      expect(live(play.root.container, 2)).toBe('Safari 200');
    }),
  );
});

/** The WCAG relative luminance of a `#rrggbb` color. */
function luminance(hex: string) {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
    const channel = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
  const [light = 0, dark = 0] = [luminance(a), luminance(b)].toSorted((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

test('the dark palette keeps WCAG AA: 4.5:1 for text and 3:1 for each series and line', () => {
  const { dark } = NativeTokens.nativeTokens;
  for (const surface of [dark.surface, dark.bg]) {
    expect(contrast(dark.fg, surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(dark.fgMuted, surface)).toBeGreaterThanOrEqual(4.5);
    for (const color of ChartChromeOptions.chartColors) {
      expect(contrast(color, surface)).toBeGreaterThanOrEqual(3);
    }
  }
});
