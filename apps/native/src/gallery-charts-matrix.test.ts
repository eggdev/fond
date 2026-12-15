import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryChartsMatrix } from '@/src/gallery-charts-matrix';

type Route = keyof ReturnType<typeof galleryChartsMatrix>;

const Sample = (name: Route) =>
  Native.component({
    name: `ChartsMatrix-${name}`,
    model: Schema.Null,
    message: Schema.Never,
    reads: Theme.nativeThemeReads,
  }).make({ init: () => null, update: {}, view: (h) => galleryChartsMatrix(h)[name]() });

const Root = (name: Route) =>
  Native.component({
    name: `ChartsMatrixRoot-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Sample(name)(h, {}) }),
  });

const byLabel = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

const mount = (name: Route) => Play.make(Root(name), {});
type Cursor = Effect.Success<ReturnType<typeof mount>>;

const run = <E>(
  name: Route,
  body: (play: Cursor) => Effect.Effect<void, E, TestDevice.TestDevice | TestHost.TestHost>,
) =>
  Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* mount(name);
      yield* body(play);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );

test('native charts-heatmap inspects cells via accessibility action and toggles dataset', () =>
  run('charts-heatmap', (play) =>
    Effect.gen(function* () {
      yield* play.expect(Locator.text('Less')).toExist();
      yield* play.expect(Locator.text('More')).toExist();

      const surface = byLabel('Activity heatmap');
      yield* play.fire(surface, 'accessibilityAction', { actionName: 'increment' });
      yield* play.expect(Locator.text('Activity')).toExist();

      yield* play.fire(byLabel('Intensity level 3'), 'press', {});
      expect(play.root.get(byLabel('Intensity level 3')).props?.['accessibilityState']).toEqual({
        selected: true,
      });

      yield* play.fire(byLabel('Next data'), 'press', {});
      yield* play.expect(Locator.text('More')).toExist();
    }),
  ));

test('native charts-heatmap-hover toggles quarter separators', () =>
  run('charts-heatmap-hover', (play) =>
    Effect.gen(function* () {
      yield* play.fire(byLabel('Toggle quarters'), 'press', {});
      const surface = byLabel('Activity heatmap hover');
      yield* play.fire(surface, 'accessibilityAction', { actionName: 'increment' });
      expect(play.root.text()).toContain('Activity');
    }),
  ));

test('native charts-heatmap-loading switches from loading skeleton to ready', () =>
  run('charts-heatmap-loading', (play) =>
    Effect.gen(function* () {
      const surface = byLabel('Activity heatmap loading');
      expect(play.root.get(surface).props?.['accessibilityValue']).toEqual({ text: 'Loading' });
      yield* play.fire(byLabel('Ready'), 'press', {});
      yield* play.fire(surface, 'accessibilityAction', { actionName: 'increment' });
      expect(play.root.text()).toContain('Activity');
    }),
  ));

test('native charts-scatter inspects points, toggles legend series, and rescales', () =>
  run('charts-scatter', (play) =>
    Effect.gen(function* () {
      yield* play.expect(Locator.text('Alpha')).toExist();
      yield* play.expect(Locator.text('Beta')).toExist();

      const surface = byLabel('Scatter plot');
      yield* play.fire(surface, 'accessibilityAction', { actionName: 'increment' });
      yield* play.expect(Locator.text('Wed, Jan 1')).toExist();

      yield* play.fire(byLabel('Alpha: 540'), 'press', {});
      expect(play.root.get(byLabel('Alpha: 540')).props?.['accessibilityState']).toEqual({
        selected: true,
      });

      yield* play.fire(byLabel('Rescale'), 'press', {});
      yield* play.expect(Locator.text('Alpha')).toExist();
    }),
  ));

test('native charts-scatter-jitter steps through jittered points', () =>
  run('charts-scatter-jitter', (play) =>
    Effect.gen(function* () {
      const surface = byLabel('Jitter scatter plot');
      expect(play.root.text()).not.toContain('Score');
      yield* play.fire(surface, 'accessibilityAction', { actionName: 'increment' });
      expect(play.root.text()).toContain('Score');
    }),
  ));

test('native charts-funnel renders stages, drop-off rates, and toggles shuffle', () =>
  run('charts-funnel', (play) =>
    Effect.gen(function* () {
      for (const text of ['Visits', '12,000', 'Signups', '7,400', '140 deals', '-38% drop']) {
        yield* play.expect(Locator.text(text)).toExist();
      }
      const surface = byLabel('Conversion funnel');
      yield* play.fire(surface, 'accessibilityAction', { actionName: 'increment' });
      expect(play.root.get(surface).props?.['accessibilityValue']).toEqual({
        text: 'Visits: 12,000 (100%)',
      });

      yield* play.fire(byLabel('Shuffle'), 'press', {});
      yield* play.expect(Locator.text('9,000')).toExist();
      yield* play.expect(Locator.text('3,200')).toExist();
    }),
  ));
