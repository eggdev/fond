import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as StudioChartsOptions from '@repo/design-system/ui/studio-charts-options';
import type { StudioKitRouteName } from '@repo/design-system/ui/studio-charts-options';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryStudioKit } from '@/src/gallery-studio-kit';

const Sample = (name: StudioKitRouteName) =>
  Native.component({
    name: `StudioKit-${name}`,
    model: Schema.Null,
    message: Schema.Never,
    reads: Theme.nativeThemeReads,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryStudioKit(h)[name](),
  });

const Root = (name: StudioKitRouteName) =>
  Native.component({
    name: `StudioKitRoot-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Sample(name)(h, {}) }),
  });

const mount = (name: StudioKitRouteName) => Play.make(Root(name), {});
type Cursor = Effect.Success<ReturnType<typeof mount>>;

const run = <E>(
  name: StudioKitRouteName,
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

const accessible = (label: string, role = 'button') =>
  Locator.make(`${role} ${label}`, (root) =>
    Locator.elements(root).filter(
      (n) =>
        n.props?.['accessibilityRole'] === role &&
        (n.props?.['accessibilityLabel'] === label ||
          String(n.props?.['accessibilityLabel']).startsWith(`${label},`)),
    ),
  );
test('native renders every studio kit route with Fabric-safe SVG for the charts', async () => {
  const titles = {
    'magnetic-drop-zone': 'Drop files here',
    'studio-member-chart': 'New members',
    'studio-payments-chart': 'Payments',
    'studio-plan-donut': 'Members by plan',
  } as const;
  for (const name of StudioChartsOptions.studioKitRouteNames) {
    await run(name, (play) =>
      Effect.sync(() => {
        expect(play.root.text()).toContain(titles[name]);
        const surfaces = Locator.elements(play.root.container).filter(
          (n) => n.tag === 'chartSvg' || n.props?.['vbWidth'] !== undefined,
        );
        if (name === 'magnetic-drop-zone') {
          expect(surfaces).toHaveLength(0);
          return;
        }
        expect(surfaces).toHaveLength(1);
        expect(surfaces[0]?.props?.['vbWidth']).toBeGreaterThan(0);
        const paths = Locator.elements(play.root.container).filter((n) => n.tag === 'chartPath');
        expect(paths.length).toBeGreaterThan(0);
        for (const path of paths) {
          expect(typeof path.props?.['d']).toBe('string');
        }
      }),
    );
  }
});

test('native drop zone takes the picked file, keeps the list and removes a file', () =>
  run('magnetic-drop-zone', (play) =>
    Effect.gen(function* () {
      yield* play.expect(Locator.text('Drop files here')).toExist();
      yield* play.fire(accessible('Drop files here'), 'press', {});
      yield* TestHost.settle;
      yield* play.expect(Locator.text('floor-plan.pdf')).toExist();
      yield* play.expect(Locator.text('2.3 MB')).toExist();
      yield* play.expect(Locator.text('PDF')).toExist();
      yield* play.expect(Locator.text('1 file ready')).toExist();

      yield* play.fire(accessible('Remove floor-plan.pdf'), 'press', {});
      expect(play.root.text()).not.toContain('floor-plan.pdf');
      yield* play.expect(Locator.text('Drop files here')).toExist();
    }),
  ));

test('native member chart inspects a day by touch, by action and switches range', () =>
  run('studio-member-chart', (play) =>
    Effect.gen(function* () {
      const chart = accessible('New members', 'adjustable');
      yield* play.fire(chart, 'accessibilityAction', { actionName: 'decrement' });
      yield* play.expect(Locator.text('+33 joined')).toExist();
      yield* play.fire(chart, 'accessibilityAction', { actionName: 'decrement' });
      yield* play.expect(Locator.text('+38 joined')).toExist();
      yield* play.fire(chart, 'pointerMove', { offsetX: 0, offsetY: 40 });
      yield* play.expect(Locator.text('+17 joined')).toExist();
      yield* play.fire(chart, 'pointerLeave', {});
      expect(play.root.text()).not.toContain('joined');

      yield* play.fire(accessible('7D'), 'press', {});
      yield* play.expect(Locator.text('+202')).toExist();
      expect(play.root.get(accessible('7D')).props?.['accessibilityState']).toEqual({
        selected: true,
      });
    }),
  ));

test('native payments chart inspects a segment and keeps a method and a branch lit', () =>
  run('studio-payments-chart', (play) =>
    Effect.gen(function* () {
      const plot = accessible('Payments by branch and method', 'image');
      yield* play.fire(plot, 'pointerMove', { offsetX: 80, offsetY: 150 });
      yield* play.expect(Locator.text('Downtown · Cash')).toExist();
      yield* play.expect(Locator.text('$129,200')).toExist();
      yield* play.fire(plot, 'pointerLeave', {});
      expect(play.root.text()).not.toContain('Downtown · Cash');

      yield* play.fire(accessible('QR'), 'press', {});
      expect(play.root.get(accessible('QR')).props?.['accessibilityState']).toEqual({
        selected: true,
      });
      yield* play.fire(accessible('QR'), 'press', {});
      expect(play.root.get(accessible('QR')).props?.['accessibilityState']).toEqual({
        selected: false,
      });
      yield* play.fire(accessible('Riverside'), 'press', {});
      expect(play.root.get(accessible('Riverside')).props?.['accessibilityState']).toEqual({
        selected: true,
      });

      yield* play.fire(accessible('Week'), 'press', {});
      yield* play.expect(Locator.text('This week')).toExist();
    }),
  ));

test('native plan donut lights a plan from the legend and switches range', () =>
  run('studio-plan-donut', (play) =>
    Effect.gen(function* () {
      yield* play.expect(Locator.text('3,676')).toExist();
      yield* play.fire(accessible('Drop-in'), 'press', {});
      expect(play.root.get(accessible('Drop-in')).props?.['accessibilityState']).toEqual({
        selected: true,
      });
      yield* play.fire(accessible('Drop-in'), 'press', {});
      expect(play.root.get(accessible('Drop-in')).props?.['accessibilityState']).toEqual({
        selected: false,
      });

      const ring = accessible('Members by plan', 'image');
      yield* play.fire(ring, 'pointerMove', { offsetX: 150, offsetY: 24 });
      yield* play.fire(ring, 'pointerLeave', {});
      yield* play.fire(accessible('Week'), 'press', {});
      yield* play.expect(Locator.text('3,501')).toExist();
    }),
  ));
