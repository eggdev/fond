import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryKanban } from '@/src/gallery-kanban';

const Route = Html.component({
  name: 'GalleryKanbanTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryKanban(h).kanban(),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

/** The live board is the first one on the page; the states follow it. */
const liveColumn = (id: string) =>
  Locator.make(`column ${id}`, (root) =>
    Locator.elements(root)
      .filter(
        (node) =>
          node.attrs?.['data-slot'] === 'kanban-column' && node.attrs?.['data-value'] === id,
      )
      .slice(0, 1),
  );

const first = (locator: Locator.Locator) =>
  Locator.make(`first ${locator.description}`, (root) => locator.all(root).slice(0, 1));

test('web kanban moves a card when the caller stores the move', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Route, {});
      const cardsIn = (column: string, title: string) =>
        play.root.all(Locator.inside(liveColumn(column), Locator.text(title)));
      expect(cardsIn('backlog', 'Research competitors')).toHaveLength(1);
      expect(cardsIn('progress', 'Research competitors')).toHaveLength(0);

      yield* play.click(
        first(HtmlLocator.role('button', { name: 'Move Research competitors to In progress' })),
      );
      expect(cardsIn('backlog', 'Research competitors')).toHaveLength(0);
      expect(cardsIn('progress', 'Research competitors')).toHaveLength(1);

      yield* play.click(
        first(HtmlLocator.role('button', { name: 'Move Research competitors to Done' })),
      );
      expect(cardsIn('done', 'Research competitors')).toHaveLength(1);
    }),
  ));

test('web kanban shows its loading, error, pending, empty and long-text states', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Route, {});
      expect(play.root.all(HtmlLocator.role('status', { name: 'Loading the board' }))).toHaveLength(
        1,
      );
      expect(play.root.text()).toContain('The sprint could not load. Check your connection.');
      const busy = play.root.all(
        Locator.make('busy card', (root) =>
          Locator.elements(root).filter((node) => node.attrs?.['aria-busy'] === 'true'),
        ),
      );
      expect(busy.length).toBeGreaterThan(0);

      const empty = Locator.inside(
        Locator.attr('data-gallery-state', 'Empty'),
        Locator.text('No cards'),
      );
      expect(play.root.all(empty)).toHaveLength(3);
      expect(play.root.text()).toContain('Rename internationalization-configuration-loader');

      yield* play.click(HtmlLocator.role('button', { name: 'Retry' }));
      expect(play.root.text()).not.toContain('The sprint could not load.');
    }),
  ));
