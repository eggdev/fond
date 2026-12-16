import { expect, test } from 'bun:test';

import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type { RadialChartName } from '@repo/design-system/ui/radial-chart';
import { radialChart } from '@repo/design-system/ui/web/radial-chart';
import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

const Root = (name: RadialChartName) =>
  Html.component({
    name: `RadialChartTest-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => radialChart(h, { name }),
  });

const plot = Locator.make('radial plot', (root) =>
  Locator.elements(root).filter(
    (node) => node.tag === 'svg' && node.attrs?.['viewBox'] === '0 0 250 250',
  ),
);
const key = (name: string) => ({ key: name, code: name });
const tooltips = (root: Parameters<typeof Locator.elements>[0]) =>
  Locator.elements(root).filter((node) => node.attrs?.['role'] === 'tooltip');

function run(
  name: RadialChartName,
  body: (
    play: HtmlPlay.HtmlPlay<null, never, never, globalThis.Record<never, never>>,
  ) => Effect.Effect<void, unknown>,
) {
  return Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        yield* body(yield* HtmlPlay.make(Root(name), {}));
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
  );
}

test('web radial charts draw one track and one bar per row, in the source palette', async () => {
  await run('chart-radial', (play) =>
    Effect.gen(function* () {
      yield* play.expect(plot).toExist();
      for (const text of [
        'Radial Chart',
        'January - June 2024',
        'Trending up by 5.2% this month',
      ]) {
        yield* play.expect(Locator.text(text)).toExist();
      }
      const paths = Locator.elements(play.root.container).filter((node) => node.tag === 'path');
      expect(paths).toHaveLength(10);
      const palette = NativeTokens.nativeTokens.dark;
      expect(paths.flatMap((node) => (node.attrs?.['fill'] ? [node.attrs['fill']] : []))).toEqual([
        palette.data1Fill,
        palette.data2Fill,
        palette.data3Fill,
        palette.data4Fill,
        palette.data5Fill,
      ]);
    }),
  );
});

test('web radial charts inspect a row by arrow key and clear on Escape', async () => {
  await run('chart-radial', (play) =>
    Effect.gen(function* () {
      expect(() => play.root.get(Locator.text('Visitors'))).toThrow();
      yield* play.fire(plot, 'keydown', key('ArrowRight'));
      for (const text of ['0', 'Visitors', '275']) {
        yield* play.expect(Locator.text(text)).toExist();
      }
      yield* play.fire(plot, 'keydown', key('ArrowRight'));
      yield* play.expect(Locator.text('200')).toExist();
      yield* play.fire(plot, 'keydown', key('Escape'));
      expect(() => play.root.get(Locator.text('200'))).toThrow();
    }),
  );
  await run('chart-radial-stacked', (play) =>
    Effect.gen(function* () {
      yield* play.fire(plot, 'keydown', key('ArrowRight'));
      for (const text of ['Mobile', '570', 'Desktop', '1,260']) {
        yield* play.expect(Locator.text(text)).toExist();
      }
    }),
  );
});

test('web radial charts name the bars, write the totals and keep the source footer', async () => {
  await run('chart-radial-label', (play) =>
    Effect.gen(function* () {
      for (const text of ['Chrome', 'Safari', 'Firefox', 'Edge', 'Other']) {
        yield* play.expect(Locator.text(text)).toExist();
      }
      expect(
        Locator.elements(play.root.container).filter((node) => node.tag === 'textPath'),
      ).toHaveLength(5);
      yield* play.fire(plot, 'keydown', key('ArrowRight'));
      expect(tooltips(play.root.container)).toHaveLength(1);
    }),
  );
  await run('chart-radial-shape', (play) =>
    Effect.gen(function* () {
      for (const text of ['1,260', 'Visitors', 'Showing total visitors for the last 6 months']) {
        yield* play.expect(Locator.text(text)).toExist();
      }
    }),
  );
});

test('web radial charts without a source tooltip are static images', async () => {
  for (const name of ['chart-radial-shape', 'chart-radial-text'] as const) {
    await run(name, (play) =>
      Effect.gen(function* () {
        const svg = play.root.get(plot);
        expect(svg.attrs?.['role']).toBe('img');
        expect(svg.attrs?.['tabindex']).toBeUndefined();
        // Nothing handles a key on the static chart, as in the source.
        const result = yield* Effect.exit(play.fire(plot, 'keydown', key('ArrowRight')));
        expect(result._tag).toBe('Failure');
        expect(tooltips(play.root.container)).toHaveLength(0);
      }),
    );
  }
});
