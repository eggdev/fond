import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryIxLists } from '@/src/gallery-ix-lists';

const route = (name: 'ix-reorder-list' | 'ix-load-more') =>
  Html.component({
    name: `GalleryIxListsTest-${name}`,
    model: Schema.Null,
    message: UiSchema.TaggedEnum({}),
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryIxLists(h)[name](),
  });

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const firstLoadMoreButton = Locator.make('first Load more button', (root) =>
  Locator.elements(root)
    .filter((node) => node.tag === 'button' && node.attrs?.['aria-busy'] === 'false')
    .slice(0, 1),
);

test('web ix-reorder-list moves items up and down and commits the new order', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-reorder-list'), {});
      const rowValues = () =>
        play.root
          .all(
            Locator.make('reorder item', (root) =>
              Locator.elements(root).filter((node) => node.attrs?.['data-slot'] === 'reorder-item'),
            ),
          )
          .map((node) => node.attrs?.['data-value']);

      expect(rowValues()).toEqual(['walk', 'keys', 'photos', 'meter', 'lease']);

      yield* play.click(HtmlLocator.role('button', { name: 'Move Unit walkthrough down' }));
      expect(rowValues()).toEqual(['keys', 'walk', 'photos', 'meter', 'lease']);
      expect(play.root.text()).toContain('Committed: keys, walk, photos, meter, lease');

      yield* play.click(HtmlLocator.role('button', { name: 'Move Unit walkthrough up' }));
      expect(rowValues()).toEqual(['walk', 'keys', 'photos', 'meter', 'lease']);
      expect(play.root.text()).toContain('Committed: walk, keys, photos, meter, lease');
    }),
  ));

test('web ix-load-more loads incrementally through error retry, loading, and complete states', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-load-more'), {});
      expect(
        play.root.all(HtmlLocator.role('button', { name: 'Load more' })).length,
      ).toBeGreaterThanOrEqual(1);

      yield* play.click(firstLoadMoreButton);
      expect(play.root.text()).toContain('Loading');

      yield* Effect.sleep(100);
      expect(play.root.text()).toContain('Could not load. Try again');

      yield* play.click(HtmlLocator.role('button', { name: 'Could not load. Try again' }));
      yield* Effect.sleep(100);
      expect(play.root.text()).toContain('Item 9');

      yield* play.click(firstLoadMoreButton);
      yield* Effect.sleep(100);
      expect(play.root.text()).toContain('Item 12');
      expect(play.root.text()).toContain('You are all caught up');
    }),
  ));
