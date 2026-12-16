import { expect, test } from 'bun:test';

import { terrainOptions } from '@repo/application/ui/gallery-activity-terrain';
import * as ActivityTerrain from '@repo/design-system/fixtures/activity-terrain';
import * as BlockActivityTerrainData from '@repo/design-system/ui/block-activity-terrain-data';
import * as BlockActivityTerrainState from '@repo/design-system/ui/block-activity-terrain-state';
import * as BlockTerrainScene from '@repo/design-system/ui/block-terrain-scene';
import { terrainKeyMessage } from '@repo/design-system/ui/web/internal/block-terrain-keys';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBlockActivityTerrain } from '@/src/gallery-block-activity-terrain';

const Demo = Html.component({
  name: 'BlockActivityTerrainTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockActivityTerrain(h)['block-activity-terrain'](),
});

const BOX = { width: 968, height: 528 };
const counts = ActivityTerrain.activityFigures[0]?.counts ?? [];
const week = {
  counts,
  max: BlockActivityTerrainData.figureStats(counts).max,
  open: ActivityTerrain.activityOpenHours,
};
const scene = BlockTerrainScene.terrainScene({
  ...week,
  view: BlockTerrainScene.TERRAIN_VIEW,
  flat: 0,
  cell: '',
  dim: false,
  ...BOX,
});
/** The nearest column and the middle of its top face. */
const front = scene.hits.at(-1);
const top = front?.polys[0] ?? [];
const aim = {
  cell: `${front?.day},${front?.hour}`,
  x: ((top[0]?.[0] ?? 0) + (top[2]?.[0] ?? 0)) / 2,
  y: ((top[0]?.[1] ?? 0) + (top[2]?.[1] ?? 0)) / 2,
};
/** A point where no column is drawn. */
const bare = (hits: typeof scene.hits) => {
  for (let y = 2; y < BOX.height; y += 40) {
    for (let x = 2; x < BOX.width; x += 40) {
      if (BlockTerrainScene.pickCell(hits, x, y) === null) {
        return { x, y };
      }
    }
  }
  return { x: -1, y: -1 };
};
const ground = bare(scene.hits);
const flownScene = BlockTerrainScene.terrainScene({
  ...week,
  view: {
    ...BlockTerrainScene.TERRAIN_VIEW,
    zoom: BlockTerrainScene.FLY_ZOOM,
    x: BlockTerrainScene.worldX(front?.hour ?? 0),
    y: BlockTerrainScene.worldZ(front?.day ?? 0),
  },
  flat: 0,
  cell: aim.cell,
  dim: true,
  ...BOX,
});
const flownGround = bare(flownScene.hits);

/** The real state with its model printed and a button for each message under test. */
const probes: ReadonlyArray<
  readonly [string, typeof BlockActivityTerrainState.BlockActivityTerrainMessage.Type]
> = [
  ['fly in', BlockActivityTerrainState.BlockActivityTerrainMessage.FlyIn({ cell: '2,9' })],
  ['reset', BlockActivityTerrainState.BlockActivityTerrainMessage.Reset()],
  ['heatmap', BlockActivityTerrainState.BlockActivityTerrainMessage.SetMode({ mode: 'heatmap' })],
  ['measure', BlockActivityTerrainState.BlockActivityTerrainMessage.Measured(BOX)],
  ['press column', BlockActivityTerrainState.BlockActivityTerrainMessage.Press(aim)],
  [
    'lift column',
    BlockActivityTerrainState.BlockActivityTerrainMessage.Lift({ x: aim.x + 1, y: aim.y }),
  ],
  ['press ground', BlockActivityTerrainState.BlockActivityTerrainMessage.Press(ground)],
  ['press flown ground', BlockActivityTerrainState.BlockActivityTerrainMessage.Press(flownGround)],
  ['lift flown ground', BlockActivityTerrainState.BlockActivityTerrainMessage.Lift(flownGround)],
  ['lift ground', BlockActivityTerrainState.BlockActivityTerrainMessage.Lift(ground)],
  ['drag', BlockActivityTerrainState.BlockActivityTerrainMessage.Drag({ dx: 30, dy: 0 })],
  ['drop', BlockActivityTerrainState.BlockActivityTerrainMessage.Drop()],
];
const Probe = Html.component(BlockActivityTerrainState.blockActivityTerrainSpec).make({
  ...BlockActivityTerrainState.blockActivityTerrainState,
  view: (h, model) =>
    h.div.children(
      h.p
        .attr('role', 'status')
        .children(
          [
            model.mode,
            model.flown ? 'flown' : 'whole',
            `cell ${model.cell}`,
            `zoom ${model.view.zoom.toFixed(2)} of ${model.target.zoom.toFixed(2)}`,
            `yaw ${model.view.yaw.toFixed(2)}`,
            `flat ${model.flat.toFixed(2)}`,
          ].join(' | '),
        ),
      probes.map(([name, message]) => h.button.key(name).on('click', message).children(name)),
    ),
});

const props = BlockActivityTerrainState.blockActivityTerrainProps(terrainOptions(), false);
const reduced = BlockActivityTerrainState.blockActivityTerrainProps(terrainOptions(), true);

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

/** The live block's control, the first of the frames on the page. */
const first = (locator: Locator.Locator) =>
  Locator.make(`first ${locator.description}`, (root) => locator.all(root).slice(0, 1));
const radio = (name: string) => first(HtmlLocator.role('radio', { name }));
const button = (name: string) => first(HtmlLocator.role('button', { name }));
const state = (play: { readonly root: { text: () => string } }) => play.root.text();

test('web terrain opens on the week of bookings with the plain-text table behind the canvas', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      const text = play.root.text();
      expect(text).toContain('When the clinics are busy');
      expect(text).toContain('Showing the whole week of bookings.');
      expect(text).toContain('Bookings by day, 2,796 in total');
      expect(text).toContain('Up7.5%');
      expect(text).toContain('09:00 to 10:00');
      expect(text).toContain('592 bookings');
      expect(play.root.get(HtmlLocator.role('application')).attrs?.['aria-label']).toMatch(
        /^Bookings by day and hour\./u,
      );
      expect(text).toContain('09:00, 78');
    }),
  ));

test('web terrain figure picker swaps the figure, its totals and the fall arrow', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(radio('Messages'));
      const text = play.root.text();
      expect(text).toContain('Showing the whole week of messages.');
      expect(text).toContain('Messages by day, 1,951 in total');
      expect(text).toContain('Down5.7%');
      expect(text).toContain('409 messages');
      yield* play.click(radio('Check-ins'));
      expect(play.root.text()).toContain('Up3.1%');
      // The mode and the zoom buttons are in the page and press without error.
      yield* play.click(radio('Heatmap'));
      yield* play.click(button('Zoom in'));
      yield* play.click(button('Show the whole week'));
      expect(play.root.text()).toContain('Showing the whole week of check-ins.');
    }),
  ));

test('web terrain eases the view toward a flown-in hour, then settles', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Probe, props);
      yield* play.click(button('fly in'));
      expect(state(play)).toMatch(/terrain \| flown \| cell 2,9 \| zoom 1\.\d+ of 3\.40/u);
      yield* TestClock.adjust('200 millis');
      yield* TestHost.settle;
      const midway = /zoom (\d\.\d+) of 3\.40/u.exec(state(play))?.[1];
      expect(Number(midway)).toBeGreaterThan(1);
      expect(Number(midway)).toBeLessThan(3.4);
      yield* TestClock.adjust('3000 millis');
      yield* TestHost.settle;
      expect(state(play)).toContain('zoom 3.40 of 3.40');

      yield* play.click(button('reset'));
      yield* TestClock.adjust('3000 millis');
      yield* TestHost.settle;
      expect(state(play)).toContain('terrain | whole | cell  | zoom 1.00 of 1.00');
    }),
  ));

test('web terrain flattens to a heatmap and drops the fly-in', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Probe, props);
      yield* play.click(button('fly in'));
      yield* play.click(button('heatmap'));
      expect(state(play)).toContain('heatmap | whole | cell 2,9');
      expect(state(play)).toContain('flat 0.00');
      yield* TestClock.adjust('3000 millis');
      yield* TestHost.settle;
      expect(state(play)).toContain('flat 1.00');
      // A drag does not turn a flat map.
      yield* play.click(button('drag'));
      expect(state(play)).toContain('yaw 0.00');
    }),
  ));

test('web terrain with reduced motion jumps to the view and never runs a frame loop', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Probe, reduced);
      yield* play.click(button('fly in'));
      expect(state(play)).toContain('zoom 3.40 of 3.40');
      yield* play.click(button('heatmap'));
      expect(state(play)).toContain('flat 1.00');
    }),
  ));

test('web terrain tap flies to the column under the touch; ground and drags do not', () =>
  run(
    Effect.gen(function* () {
      expect(front).toBeDefined();
      const play = yield* HtmlPlay.make(Probe, reduced);
      yield* play.click(button('measure'));
      yield* play.click(button('press ground'));
      yield* play.click(button('lift ground'));
      expect(state(play)).toContain('terrain | whole | cell  |');

      yield* play.click(button('press column'));
      yield* play.click(button('lift column'));
      expect(state(play)).toContain(`terrain | flown | cell ${aim.cell} | zoom 3.40`);
      // Tapping bare ground once flown in shows the whole week again.
      yield* play.click(button('press flown ground'));
      yield* play.click(button('lift flown ground'));
      expect(state(play)).toContain('terrain | whole | cell  | zoom 1.00 of 1.00');

      // A touch that turned the terrain is not a tap.
      yield* play.click(button('press column'));
      yield* play.click(button('drag'));
      yield* play.click(button('drop'));
      yield* play.click(button('lift column'));
      expect(state(play)).toContain('terrain | whole | cell  |');
      expect(state(play)).toContain('yaw 0.98');
    }),
  ));

const key = (cur: Parameters<typeof terrainKeyMessage>[0], name: string, shift = false) =>
  terrainKeyMessage(cur, {
    key: name,
    shiftKey: shift,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
  });

test('web terrain keys: arrows pick hours, Enter flies in, Escape resets, plus zooms', () => {
  const at = {
    mode: 'terrain',
    peakHour: 9,
    open: ActivityTerrain.activityOpenHours,
    cell: '',
    flown: false,
  } as const;
  // The first arrow lands on the busiest hour of the week, Monday 09:00.
  expect(key(at, 'ArrowRight')).toEqual(
    BlockActivityTerrainState.BlockActivityTerrainMessage.Highlight({ cell: '0,9' }),
  );
  expect(key({ ...at, cell: '0,9' }, 'ArrowRight')).toEqual(
    BlockActivityTerrainState.BlockActivityTerrainMessage.Highlight({ cell: '0,10' }),
  );
  expect(key({ ...at, cell: '0,9' }, 'ArrowUp')).toEqual(
    BlockActivityTerrainState.BlockActivityTerrainMessage.Highlight({ cell: '0,9' }),
  );
  expect(key({ ...at, cell: '0,9' }, 'ArrowDown')).toEqual(
    BlockActivityTerrainState.BlockActivityTerrainMessage.Highlight({ cell: '1,9' }),
  );
  // Sunday opens at 07:00: moving down from Saturday 06:00 stays on an open hour.
  expect(key({ ...at, cell: '5,6' }, 'ArrowDown')).toEqual(
    BlockActivityTerrainState.BlockActivityTerrainMessage.Highlight({ cell: '6,7' }),
  );
  expect(key({ ...at, cell: '0,9', flown: true }, 'ArrowRight')).toEqual(
    BlockActivityTerrainState.BlockActivityTerrainMessage.FlyIn({ cell: '0,10' }),
  );
  expect(key({ ...at, cell: '0,9' }, 'Enter')).toEqual(
    BlockActivityTerrainState.BlockActivityTerrainMessage.FlyIn({ cell: '0,9' }),
  );
  expect(key({ ...at, mode: 'heatmap', cell: '0,9' }, 'Enter')).toEqual(
    BlockActivityTerrainState.BlockActivityTerrainMessage.Highlight({ cell: '0,9' }),
  );
  expect(key(at, 'Escape')).toEqual(BlockActivityTerrainState.BlockActivityTerrainMessage.Reset());
  expect(key(at, '+')).toEqual(
    BlockActivityTerrainState.BlockActivityTerrainMessage.ZoomBy({ factor: 1.25 }),
  );
  expect(key(at, '-')).toEqual(
    BlockActivityTerrainState.BlockActivityTerrainMessage.ZoomBy({ factor: 1 / 1.25 }),
  );
  expect(key(at, 'ArrowLeft', true)).toEqual(
    BlockActivityTerrainState.BlockActivityTerrainMessage.Nudge({ yaw: -0.14, pitch: 0 }),
  );
  expect(key({ ...at, mode: 'heatmap' }, 'ArrowLeft', true)).toBeUndefined();
  expect(key(at, 'a')).toBeUndefined();
});

test('web terrain shows loading, an error that retries, and an empty state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Loading');
      expect(play.root.text()).toContain('Could not load the activity. Try again.');
      expect(play.root.text()).toContain('No activity yet');

      yield* play.click(HtmlLocator.role('button', { name: 'Retry' }));
      expect(play.root.text()).not.toContain('Could not load the activity');
      yield* TestClock.adjust('700 millis');
      yield* TestHost.settle;
      expect(play.root.all(HtmlLocator.role('application')).length).toBe(2);
    }),
  ));
