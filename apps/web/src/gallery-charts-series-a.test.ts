import { expect, test } from 'bun:test';

import * as AdvancedLineOverlayOptions from '@repo/design-system/ui/advanced-line-overlay-options';
import type { AdvancedLineOverlayRouteName } from '@repo/design-system/ui/advanced-line-overlay-options';
import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryChartsSeriesA } from '@/src/gallery-charts-series-a';

const Sample = (name: AdvancedLineOverlayRouteName) =>
  Html.component({
    name: `ChartsSeriesA-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryChartsSeriesA(h)[name](),
  });

const run = <E>(
  name: AdvancedLineOverlayRouteName,
  body: (
    play: HtmlPlay.HtmlPlay<null, never, never, globalThis.Record<never, never>>,
  ) => Effect.Effect<void, E, TestHost.TestHost>,
) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Sample(name), {});
        yield* body(play);
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );

const hitColumn = (row: number) =>
  Locator.make(`hit column ${row}`, (root) =>
    Locator.elements(root).filter(
      (node) => node.tag === 'rect' && node.attrs?.['data-row'] === String(row),
    ),
  );

test('web renders all 11 Set A chart routes', async () => {
  for (const name of AdvancedLineOverlayOptions.advancedLineOverlayRouteNames) {
    await run(name, (play) =>
      Effect.sync(() => {
        const svgs = Locator.elements(play.root.container).filter((n) => n.tag === 'svg');
        expect(svgs.length).toBeGreaterThan(0);
      }),
    );
  }
});

test('web data-change demos switch datasets and support hover and keyboard inspection', async () => {
  await run('charts-area-data-change', (play) =>
    Effect.gen(function* () {
      yield* play.expect(Locator.text('Jan 1')).toExist();
      yield* play.expect(Locator.text('Jan 24')).toExist();

      yield* play.fire(HtmlLocator.role('button', { name: 'Rescale' }), 'click');
      yield* play.expect(Locator.text('100k')).toExist();

      yield* play.fire(HtmlLocator.role('button', { name: 'Longer' }), 'click');
      yield* play.expect(Locator.text('Feb 9')).toExist();

      yield* play.fire(hitColumn(0), 'pointerenter', { pointerType: 'mouse' });
      yield* play.expect(Locator.text('Wed, Jan 1')).toExist();

      const app = HtmlLocator.role('application');
      yield* play.fire(app, 'keydown', { key: 'ArrowRight' });
      yield* play.expect(Locator.text('Thu, Jan 2')).toExist();

      yield* play.fire(app, 'keydown', { key: 'Escape' });
      expect(play.root.text()).not.toContain('Thu, Jan 2');
    }),
  );
});

test('web charts-area-loading renders pulse and sweep loading states', async () => {
  await run('charts-area-loading', (play) =>
    Effect.gen(function* () {
      yield* play.expect(Locator.text('Loading')).toExist();
      yield* play.expect(Locator.text('Fetching')).toExist();
      const modes = Locator.elements(play.root.container)
        .map((n) => n.attrs?.['data-loading-style'])
        .filter(Boolean);
      expect(modes).toEqual(['pulse', 'sweep']);
    }),
  );
});

test('web charts-area-value-labels renders integer and compact value labels', async () => {
  await run('charts-area-value-labels', (play) =>
    Effect.gen(function* () {
      yield* play.expect(Locator.text('9,000')).toExist();
      yield* play.expect(Locator.text('9.0k')).toExist();
      expect(play.root.text()).toContain('9,000');
      expect(play.root.text()).toContain('9.0k');
    }),
  );
});

test('web charts-brush updates selected date window and renders diagonal pattern strip', async () => {
  await run('charts-brush', (play) =>
    Effect.gen(function* () {
      yield* play.expect(Locator.text('Range: Jan 21 – Feb 25')).toExist();
      yield* play.fire(HtmlLocator.role('button', { name: 'Later' }), 'click');
      yield* play.expect(Locator.text('Range: Jan 29 – Mar 5')).toExist();
      yield* play.fire(HtmlLocator.role('button', { name: 'Reset' }), 'click');
      yield* play.expect(Locator.text('Range: Jan 21 – Feb 25')).toExist();

      const patterns = Locator.elements(play.root.container)
        .map((n) => n.attrs?.['data-brush-pattern'])
        .filter(Boolean);
      expect(patterns).toContain('diagonal');
    }),
  );
});

test('web backdrop, background, band, bollinger and dashed tail overlays render and update', async () => {
  await run('charts-line-backdrop', (play) =>
    Effect.gen(function* () {
      const sides = Locator.elements(play.root.container)
        .map((n) => n.attrs?.['data-overlay-backdrop'])
        .filter(Boolean);
      expect(sides).toEqual(['above', 'below']);
      yield* play.fire(HtmlLocator.role('button', { name: 'Change data' }), 'click');
      yield* play.expect(Locator.text('2k')).toExist();
    }),
  );

  await run('charts-line-background', (play) =>
    Effect.sync(() => {
      const patterns = Locator.elements(play.root.container)
        .map((n) => n.attrs?.['data-overlay-background'])
        .filter(Boolean);
      expect(patterns).toEqual(['grid', 'dots']);
    }),
  );

  await run('charts-line-band', (play) =>
    Effect.gen(function* () {
      yield* play.fire(hitColumn(4), 'pointerenter', { pointerType: 'mouse' });
      yield* play.expect(Locator.text('Range')).toExist();
      yield* play.fire(HtmlLocator.role('button', { name: 'Change data' }), 'click');
      yield* play.expect(Locator.text('3k')).toExist();
    }),
  );

  await run('charts-line-bollinger', (play) =>
    Effect.gen(function* () {
      yield* play.fire(hitColumn(10), 'pointerenter', { pointerType: 'mouse' });
      yield* play.expect(Locator.text('Bollinger')).toExist();
      yield* play.expect(Locator.text('SMA')).toExist();
      yield* play.expect(Locator.text('Price')).toExist();
    }),
  );

  await run('charts-line-dash-tail', (play) =>
    Effect.sync(() => {
      const dashed = Locator.elements(play.root.container)
        .map((n) => n.attrs?.['data-dashed-tail'])
        .filter(Boolean);
      expect(dashed).toEqual(['revenue', 'cost', 'revenue']);
    }),
  );
});
