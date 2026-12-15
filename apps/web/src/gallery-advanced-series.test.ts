import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryAdvancedSeries } from '@/src/gallery-advanced-series';

const Samples = (name: 'charts-line' | 'charts-area') =>
  Html.component({
    name: `AdvancedSeries-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({ init: () => null, update: {}, view: (h) => galleryAdvancedSeries(h)[name]() });

const mouse = { pointerType: 'mouse' };
/** The transparent hit column over one data row. */
const column = (row: number) =>
  Locator.make(`hit column ${row}`, (root) =>
    Locator.elements(root).filter(
      (node) => node.tag === 'rect' && node.attrs?.['data-row'] === String(row),
    ),
  );
/** The plot group that clears the inspection when the pointer leaves it. */
const plot = Locator.make('plot group', (root) =>
  Locator.elements(root)
    .filter((node) => node.tag === 'g' && node.attrs?.['transform'] === 'translate(40,40)')
    .slice(0, 1),
);
/** The opacity of each series' dimming group, in series order. */
const dims = (root: Parameters<typeof Locator.elements>[0]) =>
  Locator.elements(root)
    .filter((node) => node.tag === 'g' && node.attrs?.['opacity'] !== undefined)
    .map((node) => node.attrs?.['opacity']);

test('web charts-area inspects the nearest day with a tooltip, dots and date pill', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Samples('charts-area'), {});
        for (const text of ['Jan 1', 'Jan 9', 'Jan 17', 'Jan 24', '0', '500', '1k', '1.5k']) {
          yield* play.expect(Locator.text(text)).toExist();
        }
        expect(dims(play.root.container)).toEqual(['1', '1']);
        expect(play.root.text()).not.toContain('Wed, Jan 15');

        yield* play.fire(column(14), 'pointerenter', mouse);
        for (const text of ['Wed, Jan 15', 'visitors', '1,284', 'signups', '636']) {
          yield* play.expect(Locator.text(text)).toExist();
        }
        expect(dims(play.root.container)).toEqual(['0.6', '0.6']);

        yield* play.fire(column(22), 'pointerenter', mouse);
        yield* play.expect(Locator.text('Thu, Jan 23')).toExist();
        expect(play.root.text()).not.toContain('Wed, Jan 15');

        yield* play.fire(plot, 'pointerleave', mouse);
        expect(play.root.text()).not.toContain('Thu, Jan 23');
        expect(dims(play.root.container)).toEqual(['1', '1']);
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});

test('web charts-line dims the other series while a legend row is hovered or focused', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Samples('charts-line'), {});
        for (const text of ['Revenue', '1,240', 'Cost', '760']) {
          yield* play.expect(Locator.text(text)).toExist();
        }
        const cost = HtmlLocator.role('listitem', { name: 'Cost: 760' });
        const revenue = HtmlLocator.role('listitem', { name: 'Revenue: 1,240' });

        yield* play.fire(cost, 'pointerenter', mouse);
        expect(dims(play.root.container)).toEqual(['0.3', '1']);
        yield* play.fire(cost, 'pointerleave', mouse);
        expect(dims(play.root.container)).toEqual(['1', '1']);

        yield* play.fire(revenue, 'focus');
        expect(dims(play.root.container)).toEqual(['1', '0.3']);
        yield* play.fire(revenue, 'blur');
        expect(dims(play.root.container)).toEqual(['1', '1']);

        yield* play.fire(column(0), 'pointerenter', mouse);
        for (const text of ['Wed, Jan 1', 'revenue', '900', 'cost', '660']) {
          yield* play.expect(Locator.text(text)).toExist();
        }
        expect(dims(play.root.container)).toEqual(['0.3', '0.3']);
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});
