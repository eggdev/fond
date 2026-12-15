import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { animatedSignature } from '@repo/design-system/ui/native/animated-signature';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { gallerySvgTraces } from '@/src/gallery-svg-traces';

const some = <T>(value: T | undefined): T => {
  if (value === undefined) {
    throw new Error('Expected a value');
  }
  return value;
};

type Route = 'animated-signature' | 'apple-hello' | 'logo-trace-loader';

const route = (name: Route) => {
  const Inner = Native.component({
    name: `NativeGallerySvgTracesInner-${name}`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({ init: () => null, update: {}, view: (h) => gallerySvgTraces(h)[name]() });
  return Native.component({
    name: `NativeGallerySvgTracesRoot-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
  });
};

const run = <A>(
  body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost | TestDevice.TestDevice>,
) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'), TestClock.layer())),
    ) as Effect.Effect<A, unknown, never>,
  );

const withProp = (name: string, key: string, value: unknown) =>
  Locator.make(name, (root) =>
    Locator.elements(root).filter((node) => node.props?.[key] === value),
  );
const labelled = (label: string) => withProp(label, 'accessibilityLabel', label);
const surfaces = Locator.make('fabric svg surface', (root) =>
  Locator.elements(root).filter((node) => node.tag === 'chartSvg'),
);
const strokes = Locator.make('trace stroke', (root) =>
  Locator.elements(root).filter((node) => node.tag === 'chartPath'),
);

const number = (value: unknown) => (typeof value === 'number' ? value : Number.NaN);
const dash = (node: { readonly props?: globalThis.Record<string, unknown> | undefined }) => {
  const array = node.props?.['strokeDasharray'];
  return globalThis.Array.isArray(array) ? array.map(number) : [];
};

test('native animated signature draws one Fabric stroke: hidden at first, whole once played', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('animated-signature'), {});
      yield* TestHost.settle;
      expect(play.root.all(surfaces)).toHaveLength(1);
      const image = play.root.get(withProp('signature', 'accessibilityRole', 'image'));
      expect(image.props?.['accessibilityLabel']).toBe('Animated signature');

      const start = play.root.get(strokes);
      const [length = 0] = dash(start);
      expect(length).toBeGreaterThan(500);
      expect(dash(start)).toEqual([length, length]);
      expect(start.props?.['strokeLinecap']).toBe(1);
      expect(start.props?.['strokeLinejoin']).toBe(1);
      expect(number(start.props?.['strokeDashoffset'])).toBeCloseTo(length, 3);
      expect(start.props?.['strokeOpacity']).toBe(0);

      yield* TestClock.adjust('1 second');
      const middle = play.root.get(strokes);
      const offset = number(middle.props?.['strokeDashoffset']);
      expect(offset).toBeGreaterThan(0);
      expect(offset).toBeLessThan(length);
      expect(middle.props?.['strokeOpacity']).toBe(1);

      yield* TestClock.adjust('2 seconds');
      expect(number(play.root.get(strokes).props?.['strokeDashoffset'])).toBe(0);
    }),
  ));

test('native animated signature starts over when Replay is pressed', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('animated-signature'), {});
      yield* TestHost.settle;
      yield* TestClock.adjust('3 seconds');
      expect(number(play.root.get(strokes).props?.['strokeDashoffset'])).toBe(0);
      yield* play.fire(labelled('Replay signature'), 'press');
      yield* TestHost.settle;
      expect(number(play.root.get(strokes).props?.['strokeDashoffset'])).toBeGreaterThan(500);
    }),
  ));

test('native animated signature draws its strokes one after the other, in the view box it is given', () =>
  run(
    Effect.gen(function* () {
      const Page = Native.component({
        name: 'NativeGallerySvgTracesTwoStrokes',
        reads: Theme.nativeThemeReads,
        model: Schema.Null,
        message: Schema.Never,
      }).make({
        init: () => null,
        update: {},
        view: (h) =>
          animatedSignature(h, {
            paths: ['M0 0L30 40', 'M0 40L30 0'],
            viewBox: '0 0 30 40',
            duration: 1,
            gap: 1,
            label: 'Cross',
          }),
      });
      const Root = Native.component({
        name: 'NativeGallerySvgTracesTwoStrokesRoot',
        model: Schema.Null,
        message: Schema.Never,
      }).make({
        init: () => null,
        update: {},
        view: (h) => Theme.NativeThemeProvider(h, { view: () => Page(h, {}) }),
      });
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      const [first, second] = play.root.all(strokes);
      expect(dash(some(first))).toEqual([50, 50]);
      expect(play.root.get(surfaces).props?.['vbWidth']).toBe(30);
      expect(play.root.get(surfaces).props?.['vbHeight']).toBe(40);
      yield* TestClock.adjust('1500 millis');
      const [drawn, waiting] = play.root.all(strokes);
      expect(number(some(drawn).props?.['strokeDashoffset'])).toBe(0);
      expect(number(some(waiting).props?.['strokeDashoffset'])).toBe(50);
      expect(some(second).props?.['strokeOpacity']).toBe(0);
    }),
  ));

test('native apple hello draws two Fabric strokes, the second after the first has begun', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('apple-hello'), {});
      yield* TestHost.settle;
      expect(play.root.all(surfaces)).toHaveLength(1);
      expect(play.root.get(labelled('hello')).props?.['accessibilityRole']).toBe('image');
      expect(play.root.all(strokes)).toHaveLength(2);

      yield* TestClock.adjust('600 millis');
      const [swash, ello] = play.root.all(strokes);
      const swashLength = dash(some(swash))[0] ?? 0;
      expect(number(some(swash).props?.['strokeDashoffset'])).toBeGreaterThan(0);
      expect(number(some(swash).props?.['strokeDashoffset'])).toBeLessThan(swashLength * 0.6);
      expect(some(swash).props?.['strokeOpacity']).toBe(1);
      expect(number(some(ello).props?.['strokeDashoffset'])).toBe(dash(some(ello))[0]);
      expect(some(ello).props?.['strokeOpacity']).toBe(0);

      yield* TestClock.adjust('4 seconds');
      const [swashDone, elloDone] = play.root.all(strokes);
      expect(number(some(swashDone).props?.['strokeDashoffset'])).toBe(0);
      expect(number(some(elloDone).props?.['strokeDashoffset'])).toBe(0);
    }),
  ));

test('native apple hello starts over when Replay is pressed', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('apple-hello'), {});
      yield* TestHost.settle;
      yield* TestClock.adjust('4 seconds');
      yield* play.fire(labelled('Replay hello'), 'press');
      yield* TestHost.settle;
      const [swash] = play.root.all(strokes);
      expect(number(some(swash).props?.['strokeDashoffset'])).toBeCloseTo(
        dash(some(swash))[0] ?? 0,
        3,
      );
    }),
  ));

test('native logo trace loader runs an arc while loading, then closes the outline and fades the logo in', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('logo-trace-loader'), {});
      yield* TestHost.settle;
      const loader = withProp('loader', 'accessibilityRole', 'progressbar');
      expect(play.root.get(loader).props?.['accessibilityLabel']).toBe('Loading');
      expect(play.root.get(loader).props?.['accessibilityState']).toEqual({ busy: true });
      expect(play.root.all(surfaces)).toHaveLength(1);
      expect(play.root.all(strokes)).toHaveLength(1);
      const [arc = 0, rest = 0] = dash(play.root.get(strokes));
      expect(arc / (arc + rest)).toBeCloseTo(0.18, 3);

      yield* TestClock.adjust('600 millis');
      expect(number(play.root.get(strokes).props?.['strokeDashoffset'])).toBeCloseTo(
        -(arc + rest) / 2,
        0,
      );

      yield* play.fire(labelled('Finish loading'), 'press');
      yield* TestHost.settle;
      expect(play.root.get(labelled('Loading complete')).props?.['accessibilityState']).toEqual({
        busy: false,
      });
      expect(play.root.all(strokes)).toHaveLength(1);

      yield* TestClock.adjust('1 second');
      const paths = play.root.all(strokes);
      expect(paths.length).toBeGreaterThan(3);
      const [outline = 0, gap = 1] = dash(some(paths[0]));
      expect(gap).toBe(0);
      expect(outline).toBeGreaterThan(2600);
      expect(number(some(paths[0]).props?.['strokeDashoffset'])).toBe(0);
      const opacities = paths.slice(1).map((path) => number(path.props?.['fillOpacity']));
      expect(opacities.every((opacity) => opacity > 0 && opacity <= 1)).toBe(true);
      expect(Math.max(...opacities)).toBe(1);
    }),
  ));

test('native logo trace loader runs again when Replay is pressed', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('logo-trace-loader'), {});
      yield* TestHost.settle;
      yield* play.fire(labelled('Finish loading'), 'press');
      yield* TestHost.settle;
      yield* TestClock.adjust('1 second');
      yield* play.fire(labelled('Replay'), 'press');
      yield* TestHost.settle;
      expect(play.root.get(labelled('Loading')).props?.['accessibilityRole']).toBe('progressbar');
      expect(play.root.all(strokes)).toHaveLength(1);
    }),
  ));
