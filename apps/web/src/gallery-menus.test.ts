import { expect, test } from 'bun:test';

import { Effect, Layer, Schema, Stream } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryMenus } from '@/src/gallery-menus';

type Route = 'dropdown-menu' | 'context-menu' | 'menubar' | 'menu-keys';
const demo = (route: Route) =>
  Html.component({ name: `Menus${route}`, model: Schema.Null, message: Schema.Never }).make({
    init: () => null,
    update: {},
    view: (h) => galleryMenus(h)[route](),
  });

const run = (body: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    body.pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer())),
    ) as Effect.Effect<void, unknown, never>,
  );

const trigger = (name: string) => HtmlLocator.role('button', { name });
const item = (name: string) => HtmlLocator.role('menuitem', { name: new RegExp(`^${name}`, 'u') });
const menu = HtmlLocator.role('menu');
const checkbox = (name: string) =>
  HtmlLocator.role('menuitemcheckbox', { name: new RegExp(`^${name}`, 'u') });
const radio = (name: string) =>
  HtmlLocator.role('menuitemradio', { name: new RegExp(`^${name}`, 'u') });
const bar = (name: string) => HtmlLocator.role('menuitem', { name });
const rightClick = { button: 2, clientX: 140, clientY: 60, pointerType: 'mouse' };
const released = TestClock.adjust('200 millis');

/*
 * `TestHost` never runs a mount's body, and the menubar learns its triggers
 * from one that scans the page. So the test sends what that mount would have:
 * a definition of the kit's mount name stands in for it.
 */
type Found = {
  readonly _tag: 'FoundTriggers';
  readonly triggers: string[];
  readonly rtl: boolean;
};
const trackMenubar = Mount.makeStream(
  'TrackMenubar',
  {},
  () => Stream.empty as Stream.Stream<Found>,
);

test('web dropdown opens on click, moves with the arrows, picks with Enter and closes with Escape', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('dropdown-menu'), {});
      const open = trigger('Open');
      const state = () => play.root.get(open).attrs?.['data-state'];
      expect(play.root.text()).not.toContain('My Account');
      expect(state()).toBe('closed');
      yield* play.click(open);
      expect(play.root.text()).toContain('My Account');
      expect(state()).toBe('open');
      expect(play.root.get(open).attrs?.['aria-expanded']).toBe('true');
      expect(play.root.get(item('Profile')).attrs?.['data-highlighted']).toBeUndefined();
      yield* play.keydown(menu, 'ArrowDown');
      yield* play.keydown(menu, 'ArrowDown');
      expect(play.root.get(item('Billing')).attrs?.['data-highlighted']).toBeDefined();
      expect(play.root.get(item('Profile')).attrs?.['data-highlighted']).toBeUndefined();
      yield* play.keydown(item('Billing'), 'Enter');
      expect(state()).toBe('closed');
      yield* TestClock.adjust('200 millis');
      expect(play.root.text()).not.toContain('My Account');
      yield* play.click(open);
      yield* play.keydown(menu, 'Escape');
      expect(state()).toBe('closed');
      yield* play.expect(open).toBeFocused();
    }),
  );
});

test('web dropdown toggles checkbox items and picks a radio item', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('dropdown-menu'), {});
      const view = trigger('View');
      const checked = (locator: Locator.Locator) => play.root.get(locator).attrs?.['aria-checked'];
      yield* play.click(view);
      expect(checked(checkbox('Show bookmarks'))).toBe('true');
      expect(checked(checkbox('Show full URLs'))).toBe('false');
      expect(checked(radio('Pedro'))).toBe('true');
      expect(play.root.get(radio('Ana')).attrs?.['aria-disabled']).toBe('true');
      yield* play.click(checkbox('Show full URLs'));
      yield* released;
      expect(play.root.text()).not.toContain('Appearance');
      yield* play.click(view);
      expect(checked(checkbox('Show full URLs'))).toBe('true');
      yield* play.click(checkbox('Show bookmarks'));
      yield* released;
      yield* play.click(view);
      expect(checked(checkbox('Show bookmarks'))).toBe('false');
      yield* play.click(radio('Colm'));
      yield* released;
      yield* play.click(view);
      expect(checked(radio('Colm'))).toBe('true');
      expect(checked(radio('Pedro'))).toBe('false');
    }),
  );
});

test('web dropdown opens a submenu and picks from it', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('dropdown-menu'), {});
      yield* play.click(trigger('Open'));
      expect(play.root.text()).not.toContain('Message');
      expect(play.root.get(item('Keyboard shortcuts')).attrs?.['aria-disabled']).toBe('true');
      yield* play.keydown(item('Invite users'), 'ArrowRight');
      expect(play.root.get(item('Invite users')).attrs?.['aria-expanded']).toBe('true');
      expect(play.root.text()).toContain('Message');
      yield* play.click(item('Message'));
      expect(play.root.get(trigger('Open')).attrs?.['data-state']).toBe('closed');
    }),
  );
});

test('web context menu opens on a right click and closes at once on Escape', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('context-menu'), {});
      const area = Locator.text('Right click here');
      expect(play.root.text()).not.toContain('Reload');
      yield* play.fire(area, 'contextmenu', rightClick);
      expect(play.root.get(menu).attrs?.['data-state']).toBe('open');
      expect(play.root.text()).toContain('Reload');
      expect(play.root.get(item('Forward')).attrs?.['aria-disabled']).toBe('true');
      yield* play.keydown(menu, 'ArrowDown');
      expect(play.root.get(item('Back')).attrs?.['data-highlighted']).toBeDefined();
      yield* play.click(checkbox('Show Full URLs'));
      expect(play.root.text()).not.toContain('Reload');
      yield* play.fire(area, 'contextmenu', rightClick);
      expect(play.root.get(checkbox('Show Full URLs')).attrs?.['aria-checked']).toBe('true');
      yield* play.keydown(menu, 'Escape');
      expect(play.root.text()).not.toContain('Reload');
    }),
  );
});

test('web menubar moves between its menus with Left and Right', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('menubar'), {});
      const stop = (name: string) => play.root.get(bar(name)).attrs?.['tabindex'];
      const triggers = ['File', 'Edit', 'View', 'Profiles'].map((name) =>
        String(play.root.get(bar(name)).attrs?.['id']),
      );
      yield* play.mounted(trackMenubar, { _tag: 'FoundTriggers', triggers, rtl: false });
      expect(stop('File')).toBe('0');
      expect(stop('Edit')).toBe('-1');
      yield* play.keydown(bar('File'), 'ArrowRight');
      expect(stop('Edit')).toBe('0');
      expect(stop('File')).toBe('-1');
      yield* play.keydown(bar('Edit'), 'ArrowLeft');
      expect(stop('File')).toBe('0');
      yield* play.click(bar('File'));
      expect(play.root.get(bar('File')).attrs?.['aria-expanded']).toBe('true');
      expect(play.root.text()).toContain('New Tab');
      yield* play.keydown(menu, 'ArrowDown');
      yield* play.keydown(item('New Tab'), 'ArrowRight');
      // The bar follows the key; the next menu opens in the browser, where the kit finds its triggers.
      expect(stop('Edit')).toBe('0');
      expect(stop('File')).toBe('-1');
    }),
  );
});

test('web menu keys opens on the first enabled item and picks with Enter', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('menu-keys'), {});
      const edit = HtmlLocator.role('menuitem', { name: 'Edit' });
      yield* play.keydown(edit, 'ArrowDown');
      expect(play.root.get(item('Copy')).attrs?.['data-highlighted']).toBeDefined();
      expect(play.root.get(item('Cut')).attrs?.['aria-disabled']).toBe('true');
      expect(play.root.get(item('Delete')).attrs?.['aria-disabled']).toBe('true');
      yield* play.keydown(item('Copy'), 'ArrowDown');
      expect(play.root.get(item('Paste')).attrs?.['data-highlighted']).toBeDefined();
      yield* play.keydown(item('Paste'), 'Enter');
      expect(play.root.text()).not.toContain('Copy');
    }),
  );
});
