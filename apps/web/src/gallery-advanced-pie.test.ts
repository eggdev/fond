import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryAdvancedPie } from '@/src/gallery-advanced-pie';

const Samples = (name: 'charts-pie' | 'charts-pie-center') =>
  Html.component({
    name: `AdvancedPieGallery-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryAdvancedPie(h)[name](),
  });

const mouse = { pointerType: 'mouse' };
const slice = (name: string) => HtmlLocator.role('img', { name });

test('web charts-pie shares one hover between the donut, the pie and the legend', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Samples('charts-pie'), {});
        for (const text of ['#1,040', 'Total', 'Chrome', '420', 'Other', '60']) {
          yield* play.expect(Locator.text(text)).toExist();
        }
        const donut = HtmlLocator.role('group', { name: 'Browser share' });
        const pie = HtmlLocator.role('group', { name: 'Browser share pie' });
        yield* play.fire(Locator.inside(donut, slice('Safari: 260')), 'pointerenter', mouse);
        yield* play.expect(Locator.text('#260')).toExist();
        yield* play.fire(Locator.inside(pie, slice('Firefox: 180')), 'pointerenter', mouse);
        yield* play.expect(Locator.text('#180')).toExist();
        yield* play.fire(
          HtmlLocator.role('listitem', { name: 'Edge: 120' }),
          'pointerenter',
          mouse,
        );
        yield* play.expect(Locator.text('#120')).toExist();
        yield* play.fire(donut, 'pointerleave', mouse);
        yield* play.expect(Locator.text('#1,040')).toExist();
        yield* play.click(HtmlLocator.role('button', { name: 'Shuffle' }));
        yield* play.expect(Locator.text('#1,030')).toExist();
        yield* play.expect(Locator.text('250')).toExist();
        expect(() => play.root.get(Locator.text('420'))).toThrow();
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});

test('web charts-pie-center shows the hovered slice in the hole and keeps the stat cards', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Samples('charts-pie-center'), {});
        for (const text of ['Total', '$1080', 'Revenue', 'Collected', '$1,080', '1,080 USD']) {
          yield* play.expect(Locator.text(text)).toExist();
        }
        yield* play.click(HtmlLocator.role('img', { name: 'Rent: 620' }));
        yield* play.expect(Locator.text('$620')).toExist();
        yield* play.expect(Locator.text('Rent')).toExist();
        yield* play.click(HtmlLocator.role('button', { name: 'Shuffle' }));
        yield* play.click(HtmlLocator.role('img', { name: 'Fees: 410' }));
        yield* play.expect(Locator.text('$410')).toExist();
        yield* play.expect(Locator.text('1,080 USD')).toExist();
        expect(() => play.root.get(Locator.text('$620'))).toThrow();
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});
