import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as ActivityTerrain from '@repo/design-system/fixtures/activity-terrain';
import * as BlockActivityTerrainData from '@repo/design-system/ui/block-activity-terrain-data';
import * as BlockTerrainScene from '@repo/design-system/ui/block-terrain-scene';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockActivityTerrain } from '@/src/gallery-block-activity-terrain';

const Inner = Native.component({
  name: 'NativeActivityTerrainInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockActivityTerrain(h)['block-activity-terrain'](),
});
const Root = Native.component({
  name: 'NativeActivityTerrainTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']).startsWith(label)),
  );
/** The stage: the view that measures the box the terrain is drawn in. */
const stage = Locator.make('terrain stage', (root) =>
  Locator.elements(root).filter((n) =>
    n.children?.some((child) =>
      String(child.props?.['accessibilityLabel']).startsWith('Bookings by day and hour'),
    ),
  ),
);
/** Path data of a projected polygon, as opposed to an icon. */
const isPolygon = (d: unknown) => typeof d === 'string' && /^M-?\d+\.\d{2} -?\d+\.\d{2}L/u.test(d);
const paths = (play: { readonly root: { all: (l: Locator.Locator) => ReadonlyArray<unknown> } }) =>
  play.root.all(
    Locator.make('paths', (root) =>
      Locator.elements(root).filter(
        (n) => isPolygon(n.props?.['d']) && String(n.props?.['fill']).startsWith('#'),
      ),
    ),
  ) as ReadonlyArray<{ readonly props?: globalThis.Record<string, unknown> }>;

const outlines = (play: Parameters<typeof paths>[0]) =>
  play.root.all(
    Locator.make('outlines', (root) =>
      Locator.elements(root).filter(
        (n) => isPolygon(n.props?.['d']) && n.props?.['fill'] === 'none',
      ),
    ),
  );

const BOX = { width: 320, height: 360 };
const counts = ActivityTerrain.activityFigures[0]?.counts ?? [];
const front = BlockTerrainScene.terrainScene({
  counts,
  max: BlockActivityTerrainData.figureStats(counts).max,
  open: ActivityTerrain.activityOpenHours,
  view: BlockTerrainScene.TERRAIN_VIEW,
  flat: 0,
  cell: '',
  dim: false,
  ...BOX,
}).hits.at(-1);
const top = front?.polys[0] ?? [];
const aim = {
  x: ((top[0]?.[0] ?? 0) + (top[2]?.[0] ?? 0)) / 2,
  y: ((top[0]?.[1] ?? 0) + (top[2]?.[1] ?? 0)) / 2,
};
const value = front === undefined ? 0 : (counts[front.day]?.[front.hour] ?? 0);
const day = new Intl.DateTimeFormat('en-GB', { weekday: 'long' }).format(
  new Date(2024, 0, 1 + (front?.day ?? 0)),
);
const hour = String(front?.hour ?? 0).padStart(2, '0');
const named = `${day}, ${hour}:00: ${value} bookings.`;
/** The live block's control, the first of the frames on the page. */
const firstOf = (locator: Locator.Locator) =>
  Locator.make(`first ${locator.description}`, (root) => locator.all(root).slice(0, 1));

test('native terrain draws SVG, taps a column, turns, zooms and switches figure', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('When the clinics are busy');
      expect(play.root.text()).toContain('Showing the whole week of bookings.');
      expect(play.root.text()).toContain('2,796');
      expect(play.root.text()).toContain('09:00 to 10:00');
      expect(outlines(play)).toHaveLength(0);
      // Nothing is drawn until the box is measured.
      expect(paths(play)).toHaveLength(0);

      yield* play.fire(stage, 'layout', { layout: { x: 0, y: 0, ...BOX } });
      const drawn = paths(play);
      expect(drawn.length).toBeGreaterThan(200);
      const first = String(drawn[0]?.props?.['d']);
      expect(first).toMatch(/^M[\d. -]+L/u);

      // A touch that stays put is a tap on the column under it.
      const touch = labelled('Bookings by day and hour');
      yield* play.fire(touch, 'pointerDown', { offsetX: aim.x, offsetY: aim.y });
      yield* play.fire(touch, 'pointerUp', { offsetX: aim.x, offsetY: aim.y });
      expect(play.root.text()).toContain(named);
      // The column is outlined with a bold stroke.
      expect(outlines(play)).toHaveLength(1);

      yield* play.fire(labelled('Show the whole week'), 'press');
      expect(play.root.text()).toContain('Showing the whole week of bookings.');
      const whole = String(paths(play)[0]?.props?.['d']);

      // A drag turns the terrain and is not a tap.
      yield* play.fire(touch, 'pointerDown', { offsetX: aim.x, offsetY: aim.y });
      yield* play.fire(touch, 'pan', { dx: 40, dy: 0, vx: 0.1, vy: 0 });
      yield* play.fire(touch, 'panEnd', { dx: 40, dy: 0, vx: 0.1, vy: 0 });
      yield* play.fire(touch, 'pointerUp', { offsetX: aim.x, offsetY: aim.y });
      expect(String(paths(play)[0]?.props?.['d'])).not.toBe(whole);
      expect(play.root.text()).toContain('Showing the whole week of bookings.');

      const turned = String(paths(play)[0]?.props?.['d']);
      yield* play.fire(labelled('Zoom in'), 'press');
      yield* TestClock.adjust('1000 millis');
      yield* TestHost.settle;
      expect(String(paths(play)[0]?.props?.['d'])).not.toBe(turned);

      yield* play.fire(firstOf(labelled('Messages')), 'press');
      expect(play.root.text()).toContain('Showing the whole week of messages.');
      expect(play.root.text()).toContain('5.7%');
      expect(play.root.all(labelled('Down 5.7%')).length).toBe(1);

      // Flat, the map shows the same columns without turning.
      yield* play.fire(firstOf(labelled('Heatmap')), 'press');
      expect(paths(play).length).toBeGreaterThan(50);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});

test('native terrain exposes zoom as an accessibility adjustment', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(stage, 'layout', { layout: { x: 0, y: 0, ...BOX } });
      const before = String(paths(play)[0]?.props?.['d']);
      const touch = labelled('Bookings by day and hour');
      expect(play.root.get(touch).props?.['accessibilityRole']).toBe('adjustable');
      yield* play.fire(touch, 'accessibilityAction', { actionName: 'increment' });
      yield* TestClock.adjust('1000 millis');
      yield* TestHost.settle;
      expect(String(paths(play)[0]?.props?.['d'])).not.toBe(before);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});

test('native terrain shows loading, an error that retries and an empty state', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.all(labelled('Loading')).length).toBe(1);
      expect(play.root.text()).toContain('Could not load the activity. Try again.');
      expect(play.root.text()).toContain('No activity yet');

      yield* play.fire(labelled('Retry'), 'press');
      yield* TestClock.adjust('700 millis');
      yield* TestHost.settle;
      expect(play.root.all(labelled('Bookings by day and hour')).length).toBe(2);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});
