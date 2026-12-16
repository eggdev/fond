import { expect, test } from 'bun:test';

import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type { RadarChartName } from '@repo/design-system/ui/radar-chart';
import { radarChart } from '@repo/design-system/ui/web/radar-chart';
import { Schema, Effect, Layer } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

const Root = (name: RadarChartName) =>
  Html.component({
    name: `RadarChartTest-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => radarChart(h, { name }),
  });

const plot = Locator.make('radar plot', (root) =>
  Locator.elements(root).filter(
    (node) => node.tag === 'svg' && node.attrs?.['viewBox'] === '0 0 250 250',
  ),
);
const key = (name: string) => ({ key: name, code: name });

test('web radar charts render their SVG plot, month labels, series and icon legend', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Root('chart-radar-icons'), {});
        yield* play.expect(plot).toExist();
        for (const text of ['Radar Chart - Icons', 'January', 'June', 'Desktop', 'Mobile']) {
          yield* play.expect(Locator.text(text)).toExist();
        }
        const palette = NativeTokens.nativeTokens.dark;
        const elements = Locator.elements(play.root.container);
        expect(
          elements.filter(
            (node) => node.tag === 'path' && node.attrs?.['fill'] === palette.data1Fill,
          ),
        ).toHaveLength(1);
        expect(
          elements.some(
            (node) => node.tag === 'path' && node.attrs?.['fill'] === palette.data2Fill,
          ),
        ).toBe(true);
        expect(
          elements.filter((node) => node.tag === 'svg' && node.attrs?.['viewBox'] === '0 0 24 24'),
        ).toHaveLength(3);
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
  );
});

test('web radar charts inspect an axis by arrow key and clear on Escape', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Root('chart-radar-multiple'), {});
        expect(() => play.root.get(Locator.text('305'))).toThrow();
        yield* play.fire(plot, 'keydown', key('ArrowRight'));
        for (const text of ['January', '186', '80']) {
          yield* play.expect(Locator.text(text)).toExist();
        }
        yield* play.fire(plot, 'keydown', key('ArrowRight'));
        for (const text of ['February', '305', '200']) {
          yield* play.expect(Locator.text(text)).toExist();
        }
        yield* play.fire(plot, 'keydown', key('Escape'));
        expect(() => play.root.get(Locator.text('305'))).toThrow();
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
  );
});

test('web radar charts draw the radius axis ticks and the custom value labels', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const radius = yield* HtmlPlay.make(Root('chart-radar-radius'), {});
        for (const text of ['0', '80', '160', '240', '320']) {
          yield* radius.expect(Locator.text(text)).toExist();
        }
        expect(() => radius.root.get(Locator.text('February'))).toThrow();
        const labels = yield* HtmlPlay.make(Root('chart-radar-label-custom'), {});
        for (const text of ['186', '305', 'February', 'May']) {
          yield* labels.expect(Locator.text(text)).toExist();
        }
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
  );
});
