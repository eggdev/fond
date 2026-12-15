import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryDataTables } from '@/src/gallery-data-tables';

const Data = Html.component({
  name: 'DataTablesData',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryDataTables(h)['data-table'](),
});

const Filter = Html.component({
  name: 'DataTablesFilter',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryDataTables(h)['filter-table'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web data table sorts, searches, selects and paginates', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Data, {});
      const name = HtmlLocator.role('button', { name: 'Name' });
      yield* play.click(name);
      expect(play.root.text().indexOf('Cedar House')).toBeLessThan(
        play.root.text().indexOf('Elm Street Flats'),
      );
      expect(play.root.text()).toContain('1–3 of 6');

      yield* play.click(name);
      expect(play.root.text().indexOf('Riverside Lofts')).toBeLessThan(
        play.root.text().indexOf('Oak Court'),
      );

      yield* play.click(HtmlLocator.role('button', { name: 'Next page' }));
      expect(play.root.text()).toContain('4–6 of 6');
      expect(play.root.text()).toContain('Cedar House');

      yield* play.click(HtmlLocator.role('checkbox', { name: 'Select Cedar House' }));
      expect(play.root.text()).toContain('1 selected');

      yield* play.click(HtmlLocator.role('button', { name: 'Previous page' }));
      expect(play.root.text()).toContain('1–3 of 6');

      const search = HtmlLocator.role('textbox', { name: 'Search rows' });
      yield* play.type(search, 'Harbor');
      expect(play.root.text()).toContain('Harbor Lane');
      expect(play.root.text()).not.toContain('Riverside Lofts');

      yield* play.click(HtmlLocator.role('button', { name: 'Clear search' }));
      expect(play.root.text()).toContain('Riverside Lofts');
      expect(play.root.text()).toContain('Loading rows');
      expect(play.root.text()).toContain('The properties could not load. Check your connection.');
    }),
  ));

test('web filter table filters by facets and query and clears filters', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Filter, {});
      const todo = HtmlLocator.role('button', { name: /To do/u });
      yield* play.click(todo);
      expect(play.root.get(todo).attrs?.['aria-pressed']).toBe('true');
      expect(play.root.text()).toContain('Restock mango sorbet');
      expect(play.root.text()).not.toContain('Churn black sesame');

      yield* play.type(HtmlLocator.role('textbox', { name: 'Search tasks' }), 'mango');
      expect(play.root.text()).toContain('Restock mango sorbet');
      expect(play.root.text()).not.toContain('Print summer menu');

      yield* play.click(HtmlLocator.role('button', { name: 'Clear search' }));
      expect(play.root.text()).toContain('Print summer menu');

      yield* play.click(HtmlLocator.role('button', { name: /All/u }));
      expect(play.root.text()).toContain('Churn black sesame');
    }),
  ));
