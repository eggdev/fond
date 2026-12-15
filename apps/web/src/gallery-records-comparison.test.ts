import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryRecordsComparison } from '@/src/gallery-records-comparison';

/** The live table's search box: the loading table below has one too. */
const search = Locator.make('the live search box', (root) =>
  HtmlLocator.role('textbox', { name: 'Search companies' }).all(root).slice(0, 1),
);

const Root = Html.component({
  name: 'RecordsComparisonTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.div.children(
      galleryRecordsComparison(h)['records-table'](),
      galleryRecordsComparison(h)['comparison-table'](),
    ),
});

test('web records and comparison tables render accessible features and tiers', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Root, {});
        yield* play.expect(search).toExist();
        expect(play.root.text()).toContain('Aurora Scoops');
        expect(play.root.text()).toContain('4 companies');
        yield* play.type(search, 'tokyo');
        expect(play.root.text()).toContain('1 company');
        expect(play.root.text()).not.toContain('1 companies');
        expect(play.root.text()).not.toContain('Aurora Scoops');
        yield* play.click(HtmlLocator.role('checkbox', { name: 'Select Kumo Creamery, Tokyo' }));
        expect(
          play.root.get(HtmlLocator.role('checkbox', { name: 'Select Kumo Creamery, Tokyo' }))
            .attrs?.['checked'],
        ).toBeUndefined();
        // The loading table waits for its rows before it counts them, and the error says why.
        expect(play.root.all(Locator.attr('aria-busy', 'true'))).toHaveLength(1);
        expect(play.root.text()).toContain('Could not load companies. Check your connection.');
        expect(play.root.text()).not.toContain('0 companies');
        expect(play.root.text().toLowerCase()).not.toContain('record');
        expect(play.root.text()).toContain('Enterprise');
        expect(play.root.text()).toContain('Unlimited projects');
        expect(play.root.text()).toContain('×');
        expect(play.root.text()).toContain('Not included');
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
  ));
