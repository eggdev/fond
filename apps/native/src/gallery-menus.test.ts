import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryMenus } from '@/src/gallery-menus';

type Route = 'dropdown-menu' | 'context-menu' | 'menubar' | 'menu-keys';
const root = (route: Route) => {
  const Samples = Native.component({
    name: `Menus${route}`,
    model: Schema.Null,
    message: Schema.Never,
    reads: Theme.nativeThemeReads,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryMenus(h)[route](),
  });
  return Native.component({
    name: `Menus${route}Root`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Samples(h, {}) }),
  });
};

const labelled = (label: string) =>
  Locator.make(label, (node) =>
    Locator.elements(node).filter(
      (el) =>
        el.props?.['accessibilityLabel'] === label && el.props?.['accessibilityRole'] !== 'menu',
    ),
  );
type Tree = {
  readonly root: { readonly all: (locator: Locator.Locator) => ReadonlyArray<unknown> };
};
const modals = (play: Tree) => play.root.all(Locator.tag('modal')).length;
const shown = (play: Tree, text: string) => play.root.all(Locator.text(text)).length;
/** A press on a disabled row, or on an area that only long-presses, reaches no handler. */
const unhandled = <E, R>(fire: Effect.Effect<unknown, E, R>) =>
  Effect.gen(function* () {
    const exit = yield* Effect.exit(fire);
    expect(exit._tag).toBe('Failure');
  });
const provide = Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')));
const run = (effect: Effect.Effect<void, unknown, never>) => Effect.runPromise(effect);

test('native dropdown opens as a modal sheet and dismisses on a backdrop tap and on the back request', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(root('dropdown-menu'), {});
      yield* TestHost.settle;
      const open = labelled('Open');
      expect(modals(play)).toBe(0);
      yield* play.fire(open, 'press');
      expect(modals(play)).toBe(1);
      yield* play.expect(Locator.text('My Account')).toExist();
      expect(play.root.get(open).props?.['accessibilityState']).toMatchObject({ expanded: true });
      yield* play.fire(labelled('Close menu'), 'press');
      expect(modals(play)).toBe(0);
      yield* play.fire(open, 'press');
      yield* play.fire(Locator.tag('modal'), 'requestClose');
      yield* TestHost.settle;
      expect(modals(play)).toBe(0);
      expect(play.root.get(open).props?.['accessibilityState']).toMatchObject({ expanded: false });
    }).pipe(Effect.scoped, provide),
  );
});

test('native dropdown picks run their handler and close, and a disabled row takes no press', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(root('dropdown-menu'), {});
      yield* TestHost.settle;
      const view = labelled('View');
      yield* play.fire(view, 'press');
      expect(play.root.get(labelled('Show bookmarks')).props?.['accessibilityState']).toMatchObject(
        { checked: true },
      );
      expect(play.root.get(labelled('Show full URLs')).props?.['accessibilityState']).toMatchObject(
        { checked: false },
      );
      yield* play.fire(labelled('Show full URLs'), 'press');
      expect(modals(play)).toBe(0);
      yield* play.fire(view, 'press');
      expect(play.root.get(labelled('Show full URLs')).props?.['accessibilityState']).toMatchObject(
        { checked: true },
      );
      expect(play.root.get(labelled('Ana Silva')).props?.['accessibilityState']).toMatchObject({
        disabled: true,
      });
      yield* unhandled(play.fire(labelled('Ana Silva'), 'press'));
      expect(modals(play)).toBe(1);
      yield* play.fire(labelled('Colm Tuite'), 'press');
      yield* play.fire(view, 'press');
      expect(play.root.get(labelled('Colm Tuite')).props?.['accessibilityState']).toMatchObject({
        checked: true,
      });
      expect(play.root.get(labelled('Pedro Duarte')).props?.['accessibilityState']).toMatchObject({
        checked: false,
      });
    }).pipe(Effect.scoped, provide),
  );
});

test('native context menu opens on a long press and not on a press', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(root('context-menu'), {});
      yield* TestHost.settle;
      const area = labelled('Long press here');
      yield* unhandled(play.fire(area, 'press'));
      expect(modals(play)).toBe(0);
      yield* play.fire(area, 'longPress');
      expect(modals(play)).toBe(1);
      yield* play.expect(Locator.text('Reload')).toExist();
      yield* play.fire(labelled('Show Full URLs'), 'press');
      expect(modals(play)).toBe(0);
      yield* play.fire(area, 'longPress');
      expect(play.root.get(labelled('Show Full URLs')).props?.['accessibilityState']).toMatchObject(
        {
          checked: true,
        },
      );
    }).pipe(Effect.scoped, provide),
  );
});

test('native menubar opens a menu from its item and a submenu as a page with a way back', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(root('menubar'), {});
      yield* TestHost.settle;
      yield* play.fire(labelled('File'), 'press');
      expect(shown(play, 'New Tab')).toBe(1);
      yield* play.fire(labelled('Share'), 'press');
      expect(shown(play, 'Email link')).toBe(1);
      expect(shown(play, 'New Tab')).toBe(0);
      yield* play.fire(labelled('Back'), 'press');
      expect(shown(play, 'New Tab')).toBe(1);
      yield* play.fire(Locator.tag('modal'), 'requestClose');
      yield* TestHost.settle;
      expect(modals(play)).toBe(0);
      yield* play.fire(labelled('Profiles'), 'press');
      yield* play.fire(labelled('Luis'), 'press');
      yield* play.fire(labelled('Profiles'), 'press');
      expect(play.root.get(labelled('Luis')).props?.['accessibilityState']).toMatchObject({
        checked: true,
      });
    }).pipe(Effect.scoped, provide),
  );
});

test('native menu keys leaves the disabled rows without a press', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(root('menu-keys'), {});
      yield* TestHost.settle;
      yield* play.fire(labelled('Edit'), 'press');
      yield* unhandled(play.fire(labelled('Cut'), 'press'));
      expect(modals(play)).toBe(1);
      yield* play.fire(labelled('Copy'), 'press');
      expect(modals(play)).toBe(0);
    }).pipe(Effect.scoped, provide),
  );
});
