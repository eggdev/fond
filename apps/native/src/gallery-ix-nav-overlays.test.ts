import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryIxNavOverlays } from '@/src/gallery-ix-nav-overlays';

type Route = 'ix-context-menu' | 'ix-command-palette' | 'ix-tabs';

const makeRoot = (route: Route) => {
  const Inner = Native.component({
    name: `NativeIxNavOverlaysInner_${route}`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryIxNavOverlays(h)[route](),
  });
  return Native.component({
    name: `NativeIxNavOverlaysRoot_${route}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
  });
};

const byLabel = (label: string) =>
  Locator.make(`label:${label}`, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

const modals = Locator.tag('modal');

const run = (
  body: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost | TestDevice.TestDevice>,
) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );

test('native ix-context-menu opens on longPress, runs item and menu handlers, and dismisses on back', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(makeRoot('ix-context-menu'), {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('last action none, shared 0');

      // Disabled context area is marked disabled and has no modal.
      const lockedState = play.root.get(byLabel('Locked actions')).props?.['accessibilityState'];
      expect(lockedState).toEqual({ expanded: false, disabled: true });
      expect(play.root.all(modals)).toHaveLength(0);

      // Active area opens modal menu on longPress.
      yield* play.fire(byLabel('File actions'), 'longPress', {});
      yield* TestHost.settle;
      expect(play.root.all(modals)).toHaveLength(1);
      yield* play.fire(byLabel('Share link'), 'press', {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('last action share, shared 1');
      expect(play.root.all(modals)).toHaveLength(0);

      // Reopen and dismiss via hardware back requestClose.
      yield* play.fire(byLabel('File actions'), 'longPress', {});
      yield* TestHost.settle;
      expect(play.root.all(modals)).toHaveLength(1);
      yield* play.fire(modals, 'requestClose', {});
      yield* TestHost.settle;
      expect(play.root.all(modals)).toHaveLength(0);
    }),
  ));

test('native ix-command-palette filters commands, selects on press, and dismisses modal overlay', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(makeRoot('ix-command-palette'), {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('last command none');

      const searchInput = Locator.make('search input', (root) =>
        Locator.elements(root).filter(
          (node) =>
            node.tag === 'input' && node.props?.['accessibilityLabel'] === 'Command palette',
        ),
      );
      yield* play.fire(searchInput, 'input', { value: 'prettier' });
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Format document');
      yield* play.fire(byLabel('Format document'), 'press', {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('last command format-document');

      // Open overlay modal and dismiss with back requestClose.
      yield* play.fire(byLabel('Open palette'), 'press', {});
      yield* TestHost.settle;
      expect(play.root.all(modals)).toHaveLength(1);
      yield* play.fire(modals, 'requestClose', {});
      yield* TestHost.settle;
      expect(play.root.all(modals)).toHaveLength(0);
    }),
  ));

test('native ix-tabs switches active tabs and ignores disabled tabs', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(makeRoot('ix-tabs'), {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Panel for overview');
      expect(play.root.text()).toContain('Selected: overview');

      const secondSettingsTab = Locator.make('manual settings tab', (root) =>
        Locator.elements(root)
          .filter(
            (node) =>
              node.props?.['accessibilityRole'] === 'tab' &&
              node.props?.['accessibilityLabel'] === 'Settings',
          )
          .slice(1, 2),
      );
      const secondBillingTab = Locator.make('manual billing tab', (root) =>
        Locator.elements(root)
          .filter(
            (node) =>
              node.props?.['accessibilityRole'] === 'tab' &&
              node.props?.['accessibilityLabel'] === 'Billing',
          )
          .slice(1, 2),
      );

      const billingState = play.root.get(secondBillingTab).props?.['accessibilityState'];
      expect(billingState).toEqual({ selected: false, disabled: true });
      expect(play.root.text()).toContain('Selected: overview');

      yield* play.fire(secondSettingsTab, 'press', {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Selected: settings');
      expect(play.root.text()).toContain('Manual panel for settings');
    }),
  ));
