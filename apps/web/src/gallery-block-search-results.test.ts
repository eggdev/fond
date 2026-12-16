import { expect, test } from 'bun:test';

import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockSearchResults } from '@/src/gallery-block-search-results';

const Demo = Html.component({
  name: 'BlockSearchResultsTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSearchResults(h)['block-search-results'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(TestHost.layer())));

test('web search results filters by query, facet, and opens preview', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toMatch(/3\d* results/u);
      expect(play.root.text()).toContain('Reminder texts: timing and wording');

      yield* play.click(HtmlLocator.role('button', { name: 'Clear search' }));
      expect(play.root.text()).toMatch(/14\d* results/u);

      yield* play.type(
        HtmlLocator.role('combobox', { name: 'Search documents, people and files' }),
        'refund',
      );
      expect(play.root.text()).toMatch(/3\d* results/u);
      expect(play.root.text()).toContain('Card refunds and deposits');

      yield* play.click(HtmlLocator.role('button', { name: 'Open' }));
      expect(play.root.text()).toContain('Opened.');
    }),
  ));
