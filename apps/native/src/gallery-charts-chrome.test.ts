import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryChartsChrome } from '@/src/gallery-charts-chrome';

type Name = keyof ReturnType<typeof galleryChartsChrome>;
type Root = Parameters<typeof Locator.elements>[0];

const Samples = (name: Name) =>
  Native.component({
    name: `ChartsChrome-${name}`,
    model: Schema.Null,
    message: Schema.Never,
    reads: Theme.nativeThemeReads,
  }).make({ init: () => null, update: {}, view: (h) => galleryChartsChrome(h)[name]() });
const Root = (name: Name) =>
  Native.component({
    name: `ChartsChromeRoot-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Samples(name)(h, {}) }),
  });

const mount = (name: Name) => Play.make(Root(name), {});
type Cursor = Effect.Success<ReturnType<typeof mount>>;

/** Mounts a route and runs `body` on it. */
const run = <E>(
  name: Name,
  body: (play: Cursor) => Effect.Effect<void, E, TestDevice.TestDevice | TestHost.TestHost>,
) =>
  Effect.runPromise(
    Effect.gen(function* () {
      yield* body(yield* mount(name));
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );

const nodes = <N extends Locator.Node>(root: N, keep: (node: Locator.Node) => boolean) =>
  Locator.elements(root).filter(keep);
const prop = (node: Locator.Node | undefined, name: string) => node?.props?.[name];
const labelled = (label: string, nth = 0) =>
  Locator.make(`${label} #${nth}`, (root) =>
    nodes(root, (node) => prop(node, 'accessibilityLabel') === label).slice(nth, nth + 1),
  );
const look = (root: Root, label: string, nth = 0) =>
  nodes(root, (node) => prop(node, 'accessibilityLabel') === label)[nth];
const column = (index: number, nth = 0) =>
  Locator.make(`column ${index} of chart ${nth}`, (root) =>
    nodes(root, (node) => prop(node, 'testID') === `column-${index}`).slice(nth, nth + 1),
  );
const frame = (title: string) =>
  Locator.make(`chart ${title}`, (root) =>
    nodes(
      root,
      (node) =>
        prop(node, 'accessibilityLabel') === title && prop(node, 'accessibilityHint') !== undefined,
    ),
  );
const frames = (root: Root, title: string) =>
  nodes(
    root,
    (node) =>
      prop(node, 'accessibilityLabel') === title && prop(node, 'accessibilityHint') !== undefined,
  );
const panel = (root: Root) =>
  nodes(
    root,
    (node) =>
      prop(node, 'accessibilityElementsHidden') === true && prop(node, 'animation') !== undefined,
  )[0];
const cardBox = Locator.make('cursor card', (root) =>
  nodes(
    root,
    (node) =>
      node.children?.some(
        (child) =>
          prop(child, 'animation') !== undefined &&
          prop(child, 'accessibilityElementsHidden') === true,
      ) === true,
  ).slice(0, 1),
);
const opacityOf = (node: Locator.Node | undefined) => {
  const animation = prop(node, 'animation');
  const opacity =
    typeof animation === 'object' && animation !== null && 'opacity' in animation
      ? animation.opacity
      : undefined;
  return typeof opacity === 'object' && opacity !== null && 'value' in opacity
    ? opacity.value
    : undefined;
};
/** The stroke opacity of each path of one stroke color. */
const strokes = (root: Root, color: string) =>
  nodes(root, (node) => node.tag === 'chartPath' && prop(node, 'stroke') === color).map((node) =>
    prop(node, 'strokeOpacity'),
  );
const fills = (root: Root, color: string, opacity?: number) =>
  nodes(
    root,
    (node) =>
      node.tag === 'chartPath' &&
      prop(node, 'fill') === color &&
      (opacity === undefined || prop(node, 'fillOpacity') === opacity),
  ).length;
const svgTexts = (root: Root) =>
  nodes(root, (node) => node.tag === 'chartSpan').map((node) => prop(node, 'content'));

const primary = '#5e6ad2';
const secondary = '#26b5ce';
const layout = { layout: { x: 0, y: 0, width: 400, height: 256 } };

test('native charts-cursor-tooltip sits on a touched cell, follows a pointer and fades out', () =>
  run('charts-cursor-tooltip', (play) =>
    Effect.gen(function* () {
      for (const text of ['North', 'South', 'East', 'West']) {
        yield* play.expect(Locator.text(text)).toExist();
      }
      yield* play.fire(cardBox, 'layout', layout);
      expect(opacityOf(panel(play.root.container))).toBe(0);

      // The third cell's center is at 250 of 400 points, so the panel flips to its left.
      yield* play.fire(labelled('East: 1,530 visits'), 'press', {});
      expect(opacityOf(panel(play.root.container))).toBe(1);
      expect(play.root.text()).toContain('1,530 visits');
      expect(prop(panel(play.root.container), 'left')).toBe(250 - 16 - 148);
      expect(prop(panel(play.root.container), 'top')).toBe(100);
      expect(prop(look(play.root.container, 'East: 1,530 visits'), 'accessibilityState')).toEqual({
        selected: true,
      });

      yield* play.fire(labelled('East: 1,530 visits'), 'press', {});
      expect(opacityOf(panel(play.root.container))).toBe(0);

      yield* play.fire(labelled('North: 1,240 visits'), 'pointerEnter', {});
      yield* play.fire(cardBox, 'pointerMove', { offsetX: 40, offsetY: 60 });
      expect(opacityOf(panel(play.root.container))).toBe(1);
      expect(prop(panel(play.root.container), 'left')).toBe(56);
      expect(prop(panel(play.root.container), 'top')).toBe(32);
      yield* play.fire(cardBox, 'pointerLeave', {});
      expect(opacityOf(panel(play.root.container))).toBe(0);
    }),
  ));

test('native charts-legend-hover dims the other line while a legend row is pressed', () =>
  run('charts-legend-hover', (play) =>
    Effect.gen(function* () {
      for (const text of ['Revenue', '1,240', 'Cost', '760']) {
        yield* play.expect(Locator.text(text)).toExist();
      }
      expect(svgTexts(play.root.container)).toContain('Jan 1');
      expect(strokes(play.root.container, primary)).toEqual([1]);

      yield* play.fire(labelled('Cost: 760'), 'press', {});
      expect(strokes(play.root.container, primary)).toEqual([0.3]);
      expect(strokes(play.root.container, secondary)).toEqual([1]);
      expect(prop(look(play.root.container, 'Cost: 760'), 'accessibilityState')).toEqual({
        selected: true,
      });
      yield* play.fire(labelled('Cost: 760'), 'press', {});
      expect(strokes(play.root.container, primary)).toEqual([1]);

      // The second legend keeps its own state and leaves the chart alone.
      yield* play.fire(labelled('Revenue: 1,240', 1), 'press', {});
      expect(strokes(play.root.container, secondary)).toEqual([1]);
      expect(prop(look(play.root.container, 'Revenue: 1,240', 1), 'accessibilityState')).toEqual({
        selected: true,
      });
      expect(prop(look(play.root.container, 'Revenue: 1,240'), 'accessibilityState')).toEqual({
        selected: false,
      });
    }),
  ));

test('native charts-legend-progress measures each figure against its maximum', () =>
  run('charts-legend-progress', (play) =>
    Effect.gen(function* () {
      for (const text of ['Uncontrolled legend', 'Chart legend', 'Direct', 'Referral', 'Organic']) {
        yield* play.expect(Locator.text(text)).toExist();
      }
      const bars = nodes(
        play.root.container,
        (node) => prop(node, 'accessibilityRole') === 'progressbar',
      );
      expect(bars.map((bar) => prop(bar, 'accessibilityValue'))).toEqual(
        [420, 260, 580, 420, 260, 580].map((now, index) => ({
          min: 0,
          max: 600,
          now,
          text: ['70%', '43%', '97%'][index % 3],
        })),
      );
      expect(play.root.text().match(/70%/gu)).toHaveLength(1);
      yield* play.fire(labelled('Direct: 420, 70%'), 'press', {});
      expect(prop(look(play.root.container, 'Referral: 260, 43%'), 'opacity')).toBe(0.4);
      expect(prop(look(play.root.container, 'Direct: 420, 70%'), 'opacity')).toBeUndefined();
      yield* play.fire(labelled('Direct: 420, 70%'), 'press', {});
      expect(prop(look(play.root.container, 'Referral: 260, 43%'), 'opacity')).toBeUndefined();
    }),
  ));

test('native charts-shadcn-axis-label turns the rotated labels as views and keeps the rest in the SVG', () =>
  run('charts-shadcn-axis-label', (play) =>
    Effect.gen(function* () {
      const texts = svgTexts(play.root.container);
      for (const text of ['Month', 'Month of year', 'Top axis', 'Jan', 'Jun', '300']) {
        expect(texts).toContain(text);
      }
      // Fabric cannot rotate an SVG text, so the rotated labels are views over the chart.
      for (const text of ['Visitors', 'Sessions', 'Right axis']) {
        // The corner label of the third chart is also "Visitors", and it is not turned.
        expect(texts.filter((label) => label === text)).toHaveLength(text === 'Visitors' ? 1 : 0);
        yield* play.expect(Locator.text(text)).toExist();
      }
      const turned = (text: string) =>
        nodes(
          play.root.container,
          (node) => node.text === text || Locator.textOf(node) === text,
        ).find((node) => prop(node, 'transform') !== undefined);
      expect(prop(turned('Visitors'), 'transform')).toEqual([{ rotate: '-90deg' }]);
      expect(prop(turned('Sessions'), 'transform')).toEqual([{ rotate: '-90deg' }]);
      expect(prop(turned('Right axis'), 'transform')).toEqual([{ rotate: '90deg' }]);
      expect(prop(turned('Visitors'), 'textAlign')).toBe('left');
      expect(prop(turned('Right axis'), 'textAlign')).toBe('right');
      expect(prop(turned('Sessions'), 'textAlign')).toBe('center');
      expect(frames(play.root.container, 'Desktop and mobile visitors by month')).toHaveLength(1);
    }),
  ));

test('native charts-shadcn-default-legend hides a series when its button is pressed', () =>
  run('charts-shadcn-default-legend', (play) =>
    Effect.gen(function* () {
      for (const text of ['Default legend', 'DESKTOP', 'MOBILE', 'TABLET (HIDDEN)', 'Watch']) {
        yield* play.expect(Locator.text(text)).toExist();
      }
      const toggle = Locator.make('Desktop toggle', (root) =>
        nodes(
          root,
          (node) =>
            prop(node, 'accessibilityRole') === 'button' &&
            prop(node, 'accessibilityLabel') === 'Desktop',
        ),
      );
      const bars = () => fills(play.root.container, primary);
      const all = bars();
      expect(prop(play.root.get(toggle), 'accessibilityState')).toEqual({ checked: true });

      yield* play.fire(toggle, 'press', {});
      expect(prop(play.root.get(toggle), 'accessibilityState')).toEqual({ checked: false });
      expect(bars()).toBe(all - 6);
      yield* play.fire(toggle, 'press', {});
      expect(prop(play.root.get(toggle), 'accessibilityState')).toEqual({ checked: true });
      expect(bars()).toBe(all);
    }),
  ));

test('native charts-shadcn-default-tooltip shows the default and the formatted tooltip on a press', () =>
  run('charts-shadcn-default-tooltip', (play) =>
    Effect.gen(function* () {
      const tooltips = () =>
        nodes(
          play.root.container,
          (node) => prop(node, 'importantForAccessibility') === 'no-hide-descendants',
        );
      const spoken = (title: string) =>
        prop(frames(play.root.container, title)[0], 'accessibilityValue');
      expect(tooltips()).toHaveLength(0);

      yield* play.fire(column(2, 0), 'press', {});
      expect(tooltips()).toHaveLength(1);
      expect(Locator.textOf(tooltips()[0] as Locator.Node)).toBe('3Running520Swimming120');
      expect(spoken('Running and swimming by day')).toEqual({
        text: '3: Running 520, Swimming 120',
      });

      yield* play.fire(column(4, 1), 'press', {});
      expect(tooltips()).toHaveLength(1);
      expect(Locator.textOf(tooltips()[0] as Locator.Node)).toBe(
        'Day 5RUNNING = 600 kmSWIMMING = 350 km',
      );

      yield* play.fire(column(4, 1), 'press', {});
      expect(tooltips()).toHaveLength(0);
    }),
  ));

test('native charts-shadcn-title-desc names and describes each chart and steps through rows for a screen reader', () =>
  run('charts-shadcn-title-desc', (play) =>
    Effect.gen(function* () {
      const titled = frames(play.root.container, 'Visitors by month')[0];
      expect(prop(titled, 'accessibilityHint')).toBe(
        'Desktop and mobile visitors for January to June',
      );
      expect(prop(titled, 'accessibilityRole')).toBe('adjustable');
      expect(prop(frames(play.root.container, 'Desktop visitors')[0], 'accessibilityHint')).toBe(
        '',
      );
      expect(prop(frames(play.root.container, 'Visitors by browser')[0], 'accessibilityHint')).toBe(
        'Share of visitors by browser',
      );
      const value = () =>
        prop(frames(play.root.container, 'Visitors by month')[0], 'accessibilityValue');
      expect(value()).toEqual({ text: '6 points' });

      yield* play.fire(frame('Visitors by month'), 'accessibilityAction', {
        actionName: 'increment',
      });
      expect(value()).toEqual({ text: 'Jan: Desktop 186, Mobile 80' });
      yield* play.fire(frame('Visitors by month'), 'accessibilityAction', {
        actionName: 'increment',
      });
      expect(value()).toEqual({ text: 'Feb: Desktop 305, Mobile 200' });
      yield* play.fire(frame('Visitors by month'), 'accessibilityAction', {
        actionName: 'decrement',
      });
      expect(value()).toEqual({ text: 'Jan: Desktop 186, Mobile 80' });

      yield* play.fire(column(1, 2), 'press', {});
      expect(
        prop(frames(play.root.container, 'Visitors by browser')[0], 'accessibilityValue'),
      ).toEqual({
        text: 'Safari 200',
      });
    }),
  ));

const routes: ReadonlyArray<Name> = [
  'charts-cursor-tooltip',
  'charts-legend-hover',
  'charts-legend-progress',
  'charts-shadcn-axis-label',
  'charts-shadcn-default-legend',
  'charts-shadcn-default-tooltip',
  'charts-shadcn-title-desc',
];

test('every chart chrome route draws Fabric-safe SVG: finite paths, brushes, caps and view boxes', async () => {
  for (const name of routes) {
    await run(name, (play) =>
      Effect.sync(() => {
        const root = play.root.container;
        const shapes = nodes(root, (node) => node.tag === 'chartPath');
        for (const shape of shapes) {
          const d = prop(shape, 'd');
          expect(typeof d === 'string' && d.length > 0 && !/NaN|undefined|Infinity/u.test(d)).toBe(
            true,
          );
          expect(typeof prop(shape, 'fill')).toBe('string');
          const stroke = prop(shape, 'strokeLinecap');
          expect(stroke === undefined || stroke === 1).toBe(true);
          const dash = prop(shape, 'strokeDasharray');
          expect(
            dash === undefined || (globalThis.Array.isArray(dash) && dash.every(Number.isFinite)),
          ).toBe(true);
          for (const opacity of ['fillOpacity', 'strokeOpacity'] as const) {
            const value = prop(shape, opacity);
            expect(value === undefined || Number.isFinite(value)).toBe(true);
          }
        }
        for (const surface of nodes(root, (node) => node.tag === 'chartSvg')) {
          expect(prop(surface, 'vbWidth')).toBeGreaterThan(0);
          expect(prop(surface, 'vbHeight')).toBeGreaterThan(0);
          expect(prop(surface, 'bbWidth')).toBe('100%');
        }
        // Rotation is never put on an SVG text.
        for (const text of nodes(root, (node) => node.tag === 'chartText')) {
          expect(prop(text, 'transform')).toBeUndefined();
          expect(prop(text, 'matrix')).toBeUndefined();
        }
        // The cursor tooltip and the progress legend are views only; every other route draws a chart.
        const drawn = nodes(root, (node) => node.tag === 'chartSvg').length > 0;
        expect(drawn).toBe(!['charts-cursor-tooltip', 'charts-legend-progress'].includes(name));
      }),
    );
  }
});
