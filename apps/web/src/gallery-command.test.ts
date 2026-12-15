import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryCommand } from '@/src/gallery-command';

const Gallery = Html.component({
  name: 'CommandGalleryTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryCommand(h).command(),
});
const Searches = Html.component({
  name: 'CommandSearchGalleryTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryCommand(h)['command-search'](),
});

const input = HtmlLocator.role('combobox', { name: 'Type a command or search...' });
type Session = { readonly root: { readonly container: Locator.Node } };
const options = (play: Session) =>
  Locator.elements(play.root.container).filter((node) => node.attrs?.['role'] === 'option');
const names = (play: Session) => options(play).map((node) => Locator.textOf(node).trim());
const highlighted = (play: Session) =>
  options(play)
    .filter((node) => node.attrs?.['aria-selected'] === 'true')
    .map((node) => node.attrs?.['data-value']);

const run = (body: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    body.pipe(Effect.scoped, Effect.provide(Layer.mergeAll(TestHost.layer()))) as Effect.Effect<
      void,
      unknown,
      never
    >,
  );
const gallery = HtmlPlay.make(Gallery, {});

test('web command filters by typing with the source scoring and orders by score', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* gallery;
      expect(names(play)).toEqual([
        'Calendar',
        'Search Emoji',
        'Calculator',
        'Profile⌘P',
        'Billing⌘B',
        'Settings⌘S',
      ]);
      yield* play.type(input, 'se');
      // `Search Emoji` and `Settings` start words with the typed letters; Calendar does not match.
      expect(names(play).some((name) => name.startsWith('Calendar'))).toBe(false);
      expect(names(play)[0]).toContain('Search Emoji');
      yield* play.type(input, 'zzz');
      expect(names(play)).toEqual([]);
      expect(play.root.text()).toContain('No results found.');
    }),
  );
});

test('web command moves the highlight with arrow keys, skips disabled items and selects with Enter', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* gallery;
      // The first enabled item is highlighted when the list mounts.
      expect(highlighted(play)).toEqual(['Calendar']);
      yield* play.keydown(input, 'ArrowDown');
      expect(highlighted(play)).toEqual(['Search Emoji']);
      // Calculator is disabled: the next stop is the first Settings item.
      yield* play.keydown(input, 'ArrowDown');
      expect(highlighted(play)).toEqual(['Profile⌘P']);
      yield* play.keydown(input, 'ArrowUp');
      expect(highlighted(play)).toEqual(['Search Emoji']);
      yield* play.keydown(input, 'End');
      expect(highlighted(play)).toEqual(['Settings⌘S']);
      yield* play.keydown(input, 'Home');
      expect(highlighted(play)).toEqual(['Calendar']);
      yield* play.keydown(input, 'ArrowDown');
      yield* play.keydown(input, 'Enter');
      expect(play.root.text()).toContain('Picked: Search Emoji');
    }),
  );
});

test('web command shows the empty state when nothing matches and restores the list', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* gallery;
      yield* play.type(input, 'qqq');
      expect(play.root.text()).toContain('No results found.');
      yield* play.type(input, '');
      expect(names(play)).toHaveLength(6);
      expect(play.root.text()).not.toContain('No results found.');
    }),
  );
});

test('web command dialog opens from its button, filters inside, selects and closes', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* gallery;
      const dialogs = () =>
        Locator.elements(play.root.container).filter((n) => n.attrs?.['role'] === 'dialog');
      expect(dialogs()).toHaveLength(0);
      yield* play.click(HtmlLocator.role('button', { name: 'Open command palette' }));
      yield* play.expect(HtmlLocator.role('dialog')).toExist();
      const inside = () =>
        Locator.elements(dialogs()[0] ?? play.root.container)
          .filter((node) => node.attrs?.['role'] === 'option')
          .map((node) => node.attrs?.['data-value']);
      expect(inside()).toEqual(['Calendar', 'Search Emoji', 'Profile⌘P']);
      const dialogInput = input.pipe(Locator.inside(HtmlLocator.role('dialog')));
      yield* play.type(dialogInput, 'pro');
      expect(inside()).toEqual(['Profile⌘P']);
      yield* play.keydown(dialogInput, 'Enter');
      expect(play.root.text()).toContain('Picked: Profile⌘P');
      expect(dialogs()).toHaveLength(0);
    }),
  );
});

test('web command search filters suggestions, clears and shows its empty state', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Searches, {});
        const box = HtmlLocator.role('textbox', { name: 'Search planning tasks' });
        expect(play.root.text()).toContain('Forecast summer demand');
        yield* play.type(box, 'cold');
        expect(play.root.text()).toContain('Check cold-chain status');
        expect(play.root.text()).not.toContain('Forecast summer demand');
        yield* play.click(HtmlLocator.role('button', { name: 'Clear search' }));
        expect(play.root.text()).toContain('Forecast summer demand');
        yield* play.type(box, 'zzzz');
        expect(play.root.text()).toContain('No results found');
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ) as Effect.Effect<void, unknown, never>,
  );
});
