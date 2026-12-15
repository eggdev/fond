import { expect, test } from 'bun:test';

import { areaChart } from '@repo/design-system/ui/web/area-chart';
import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

const mobileSeries = { key: 'mobile', label: 'Mobile', token: 'data-2' } as const;
const desktopSeries = { key: 'desktop', label: 'Desktop', token: 'data-1' } as const;
const AreaGradient = Html.component({
  name: 'WebAreaGradientRenderTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.div.children(
      ...[true, false].map((gradient) =>
        areaChart(h, {
          key: gradient ? 'gradient' : 'solid',
          title: gradient ? 'Gradient' : 'Solid',
          data: [{ month: 'Jan', desktop: 186, mobile: 80 }],
          xKey: 'month',
          series: [mobileSeries, desktopSeries],
          gradient,
          emptyMessage: 'No visitors',
        }),
      ),
    ),
});

test('web area gradient chart renders gradient stops and references them from area paths', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(AreaGradient, {});
        const nodes = Locator.elements(play.root.container);
        expect(nodes.find((node) => node.attrs?.['id'] === 'gradient-fill-0')).toBeDefined();
        expect(
          nodes.map((node) => node.attrs).filter((attrs) => attrs?.['stop-opacity'] !== undefined),
        ).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ offset: '5%', 'stop-opacity': '0.8' }),
            expect.objectContaining({ offset: '95%', 'stop-opacity': '0.1' }),
          ]),
        );
        expect(nodes.some((node) => node.attrs?.['fill'] === 'url(#gradient-fill-0)')).toBe(true);
        // Without a gradient the fill is the series' data role.
        expect(nodes.some((node) => node.attrs?.['fill'] === 'var(--data-1-fill)')).toBe(true);
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
  );
});
