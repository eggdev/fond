import { expect, test } from 'bun:test';

import { pieChart } from '@repo/design-system/ui/web/pie-chart';
import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

const Root = Html.component({
  name: 'PieChartSelectTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => pieChart(h, { name: 'chart-pie-interactive' }),
});

const trigger = HtmlLocator.role('combobox', { name: 'Select a value' });
const options = (root: Parameters<typeof Locator.elements>[0]) =>
  Locator.elements(root).filter((node) => node.attrs?.['role'] === 'option');

test('the interactive pie opens a popup of the five months under its select and picks one', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Root, {});
        expect(options(play.root.container)).toHaveLength(0);
        yield* play.click(trigger);
        const months = options(play.root.container);
        expect(months).toHaveLength(5);
        const text = play.root.text();
        for (const month of ['January', 'February', 'March', 'April', 'May']) {
          expect(text).toContain(month);
        }
        yield* play.click(HtmlLocator.role('option', { name: 'February' }));
        expect(options(play.root.container)).toHaveLength(0);
        yield* play.expect(Locator.text('305')).toExist();
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
  );
});
