import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryCommand } from '@/src/gallery-command';

const sample = (name: string, pick: 'command' | 'command-search') => {
  const Samples = Native.component({
    name: `${name}Samples`,
    model: Schema.Null,
    message: Schema.Never,
    reads: Theme.nativeThemeReads,
  }).make({ init: () => null, update: {}, view: (h) => galleryCommand(h)[pick]() });
  return Native.component({
    name: `${name}Root`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Samples(h, {}) }),
  });
};
const Command = sample('Command', 'command');
const Search = sample('CommandSearch', 'command-search');

const where = (name: string, matches: (props: globalThis.Record<string, unknown>) => boolean) =>
  Locator.make(name, (root) => Locator.elements(root).filter((el) => matches(el.props ?? {})));
const item = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter(
      (el) => el.props?.['accessibilityRole'] === 'menuitem' && Locator.textOf(el).trim() === label,
    ),
  );
const byLabel = (label: string) => where(label, (props) => props['accessibilityLabel'] === label);
const placeholder = 'Type a command or search...';
const input = where('input', (props) => props['placeholder'] === placeholder);
const items = where('items', (props) => props['accessibilityRole'] === 'menuitem');
const backdrop = where(
  'backdrop',
  (props) => props['accessible'] === false && props['position'] === 'absolute',
);
const modal = Locator.tag('modal');

const names = (play: { readonly root: { readonly container: unknown } }) =>
  items.all(play.root.container as never).map((node) => Locator.textOf(node).trim());
const run = (body: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    body.pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ) as Effect.Effect<void, unknown, never>,
  );

test('native command filters as the input changes and shows the empty state', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(Command, {});
      expect(names(play)).toEqual([
        'Calendar',
        'Search Emoji',
        'Calculator',
        'Profile⌘P',
        'Billing⌘B',
        'Settings⌘S',
      ]);
      yield* play.fire(input, 'input', { value: 'se' });
      expect(names(play)[0]).toBe('Search Emoji');
      expect(names(play).some((name) => name.startsWith('Calendar'))).toBe(false);
      yield* play.fire(input, 'input', { value: 'zzz' });
      expect(names(play)).toEqual([]);
      yield* play.expect(Locator.text('No results found.')).toExist();
      yield* play.fire(input, 'input', { value: '' });
      expect(names(play)).toHaveLength(6);
    }),
  );
});

test('native command press selects an item and the highlight follows it', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(Command, {});
      const state = (label: string) =>
        items.all(play.root.container).find((node) => Locator.textOf(node).trim() === label)
          ?.props?.['accessibilityState'];
      // The first enabled item starts highlighted; the disabled one never is.
      expect(state('Calendar')).toMatchObject({ selected: true, disabled: false });
      expect(state('Calculator')).toMatchObject({ selected: false, disabled: true });
      yield* play.fire(item('Search Emoji'), 'press');
      yield* play.expect(Locator.text('Picked: Search Emoji')).toExist();
      expect(state('Search Emoji')).toMatchObject({ selected: true });
      expect(state('Calendar')).toMatchObject({ selected: false });
    }),
  );
});

const open = byLabel('Open command palette');

test('native command dialog is a modal panel that selects and closes', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(Command, {});
      expect(modal.all(play.root.container)).toHaveLength(0);
      yield* play.fire(open, 'press');
      yield* TestHost.settle;
      expect(modal.all(play.root.container)).toHaveLength(1);
      const panel = where('panel', (props) => props['accessibilityViewIsModal'] === true);
      // The command fills the panel edge to edge: the panel's padding is zero.
      expect(play.root.get(panel).props).toMatchObject({
        paddingHorizontal: 0,
        paddingVertical: 0,
      });
      const inside = input.pipe(Locator.inside(modal));
      yield* play.fire(inside, 'input', { value: 'pro' });
      const rows = items.pipe(Locator.inside(modal)).all(play.root.container);
      expect(rows.map((node) => Locator.textOf(node).trim())).toEqual(['Profile⌘P']);
      yield* play.fire(items.pipe(Locator.inside(modal)), 'press');
      yield* TestHost.settle;
      expect(modal.all(play.root.container)).toHaveLength(0);
      yield* play.expect(Locator.text('Picked: Profile⌘P')).toExist();
    }),
  );
});

test('native command dialog dismisses on a backdrop tap and on request-close', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(Command, {});
      yield* play.fire(open, 'press');
      yield* TestHost.settle;
      expect(modal.all(play.root.container)).toHaveLength(1);
      yield* play.fire(backdrop, 'press');
      yield* TestHost.settle;
      expect(modal.all(play.root.container)).toHaveLength(0);

      yield* play.fire(open, 'press');
      yield* TestHost.settle;
      expect(modal.all(play.root.container)).toHaveLength(1);
      yield* play.fire(modal, 'requestClose');
      yield* TestHost.settle;
      expect(modal.all(play.root.container)).toHaveLength(0);
      yield* play.expect(Locator.text('Picked: none')).toExist();
    }),
  );
});

test('native command search filters suggestions, clears and shows its empty state', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(Search, {});
      const box = where(
        'first search',
        (props) => props['accessibilityLabel'] === 'Search planning tasks',
      );
      yield* play.expect(Locator.text('Forecast summer demand')).toExist();
      yield* play.fire(box, 'input', { value: 'cold' });
      yield* play.expect(Locator.text('Check cold-chain status')).toExist();
      expect(Locator.text('Forecast summer demand').all(play.root.container)).toHaveLength(0);
      yield* play.fire(byLabel('Clear search'), 'press');
      yield* play.expect(Locator.text('Forecast summer demand')).toExist();
      yield* play.fire(box, 'input', { value: 'zzzz' });
      yield* play.expect(Locator.text('No results found')).toExist();
    }),
  );
});
