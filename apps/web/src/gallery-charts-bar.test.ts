import { expect, test } from 'bun:test';

import type { AdvancedBarRouteName } from '@repo/design-system/ui/advanced-bar-demos';
import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryChartsBar } from '@/src/gallery-charts-bar';

const Sample = (name: AdvancedBarRouteName) =>
  Html.component({
    name: `AdvancedBar-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({ init: () => null, update: {}, view: (h) => galleryChartsBar(h)[name]() });

const mouse = { pointerType: 'mouse' };
const hitBand = (row: number) =>
  Locator.make(`hit band ${row}`, (root) =>
    Locator.elements(root)
      .filter((node) => node.tag === 'rect' && node.attrs?.['data-row'] === String(row))
      .slice(0, 1),
  );
const chartRegion = Locator.make('bar chart region', (root) =>
  Locator.elements(root)
    .filter((node) => node.attrs?.['aria-roledescription'] === 'bar chart')
    .slice(0, 1),
);

const runWeb = <E>(
  name: AdvancedBarRouteName,
  body: (
    play: HtmlPlay.HtmlPlay<null, never, never, globalThis.Record<never, never>>,
  ) => Effect.Effect<void, E>,
) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Sample(name), {});
        yield* body(play);
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );

test('web charts-bar inspects bars via pointer & keyboard arrows and dims on legend hover', () =>
  runWeb('charts-bar', (play) =>
    Effect.gen(function* () {
      for (const label of ['Jan', 'Aug', 'Desktop', '2,840', 'Mobile', '1,760']) {
        yield* play.expect(Locator.text(label)).toExist();
      }
      yield* play.fire(hitBand(0), 'pointerenter', mouse);
      yield* play.expect(Locator.text('300')).toExist();

      yield* play.fire(chartRegion, 'keydown', { key: 'ArrowRight' });
      expect(play.root.get(chartRegion).attrs?.['aria-description']).toContain('Feb');

      yield* play.fire(chartRegion, 'keydown', { key: 'Escape' });
      expect(play.root.get(chartRegion).attrs?.['aria-description']).toBe(
        'Desktop and mobile by month',
      );

      const mobileLegend = HtmlLocator.role('listitem', { name: 'Mobile: 1,760' });
      yield* play.fire(mobileLegend, 'pointerenter', mouse);
      const desktopGroups = Locator.elements(play.root.container).filter(
        (n) => n.tag === 'g' && n.attrs?.['data-series'] === '0',
      );
      expect(desktopGroups.length).toBeGreaterThan(0);
      expect(desktopGroups.every((n) => n.attrs?.['opacity'] === '0.3')).toBe(true);
    }),
  ));

test('web charts-bar-annotations renders vertical & horizontal annotated charts and switches data', () =>
  runWeb('charts-bar-annotations', (play) =>
    Effect.gen(function* () {
      yield* play.expect(Locator.text('Deadline')).toExist();
      yield* play.expect(Locator.text('Change data')).toExist();
      const charts = Locator.elements(play.root.container).filter(
        (n) => n.attrs?.['aria-roledescription'] === 'bar chart',
      );
      expect(charts).toHaveLength(2);
      yield* play.fire(HtmlLocator.role('button', { name: 'Change data' }), 'click', {});
      yield* play.expect(Locator.text('Deadline')).toExist();
    }),
  ));

test('web charts-bar-depth renders 3D depth paths and toggles Single/Stacked', () =>
  runWeb('charts-bar-depth', (play) =>
    Effect.gen(function* () {
      const paths = Locator.elements(play.root.container).filter((n) => n.tag === 'path');
      expect(paths.length).toBeGreaterThan(0);
      yield* play.fire(HtmlLocator.role('button', { name: 'Stacked' }), 'click', {});
      yield* play.fire(hitBand(0), 'pointerenter', mouse);
      yield* play.expect(Locator.text('Primary')).toExist();
      yield* play.expect(Locator.text('Secondary')).toExist();
    }),
  ));

test('web charts-bar-horizontal renders regional horizontal bars and supports ArrowDown', () =>
  runWeb('charts-bar-horizontal', (play) =>
    Effect.gen(function* () {
      for (const region of ['North', 'Metro']) {
        yield* play.expect(Locator.text(region)).toExist();
      }
      yield* play.fire(chartRegion, 'keydown', { key: 'ArrowDown' });
      expect(play.root.get(chartRegion).attrs?.['aria-description']).toContain('North');
      yield* play.fire(chartRegion, 'keydown', { key: 'ArrowDown' });
      expect(play.root.get(chartRegion).attrs?.['aria-description']).toContain('South');
    }),
  ));

test('web charts-bar-loading renders shimmer skeleton and loads real chart on toggle', () =>
  runWeb('charts-bar-loading', (play) =>
    Effect.gen(function* () {
      const skeletons = Locator.elements(play.root.container).filter(
        (n) => n.tag === 'rect' && n.attrs?.['data-skeleton'] === 'true',
      );
      expect(skeletons).toHaveLength(12);
      yield* play.fire(HtmlLocator.role('button', { name: 'Load' }), 'click', {});
      yield* play.expect(Locator.text('Unload')).toExist();
      yield* play.expect(Locator.text('Jan')).toExist();
    }),
  ));

test('web charts-bar-pulse toggles pulse between paused and running', () =>
  runWeb('charts-bar-pulse', (play) =>
    Effect.gen(function* () {
      const pulseState = () =>
        Locator.elements(play.root.container).find((n) => n.attrs?.['data-pulse'])?.attrs?.[
          'data-pulse'
        ];
      expect(pulseState()).toBe('paused');
      yield* play.fire(HtmlLocator.role('button', { name: 'Run pulse' }), 'click', {});
      expect(pulseState()).toBe('running');
      yield* play.expect(Locator.text('Pause pulse')).toExist();
    }),
  ));

test('web charts-bar-squares renders stacked square cells and inspects bars', () =>
  runWeb('charts-bar-squares', (play) =>
    Effect.gen(function* () {
      const rects = Locator.elements(play.root.container).filter((n) => n.tag === 'rect');
      expect(rects.length).toBeGreaterThan(40);
      yield* play.fire(hitBand(1), 'pointerenter', mouse);
      yield* play.expect(Locator.text('Feb')).toExist();
    }),
  ));

test('web charts-bar-stacked renders three stacked series with legend', () =>
  runWeb('charts-bar-stacked', (play) =>
    Effect.gen(function* () {
      for (const label of ['Desktop', 'Mobile', 'Tablet']) {
        yield* play.expect(Locator.text(label)).toExist();
      }
      yield* play.fire(hitBand(0), 'pointerenter', mouse);
      expect(play.root.get(chartRegion).attrs?.['aria-description']).toContain('Tablet');
    }),
  ));
