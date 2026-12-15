import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryIxDisclosure } from '@/src/gallery-ix-disclosure';

const AccordionInner = Native.component({
  name: 'NativeGalleryIxAccordionInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryIxDisclosure(h)['ix-accordion'](),
});

const BannerInner = Native.component({
  name: 'NativeGalleryIxBannerInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryIxDisclosure(h)['ix-collapsible-banner'](),
});

const ShowMoreInner = Native.component({
  name: 'NativeGalleryIxShowMoreInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryIxDisclosure(h)['ix-show-more'](),
});

const wrapTheme = (
  name: string,
  inner: typeof AccordionInner | typeof BannerInner | typeof ShowMoreInner,
) =>
  Native.component({
    name,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => inner(h, {}) }),
  });

const AccordionGallery = wrapTheme('NativeGalleryIxAccordionRoot', AccordionInner);
const BannerGallery = wrapTheme('NativeGalleryIxBannerRoot', BannerInner);
const ShowMoreGallery = wrapTheme('NativeGalleryIxShowMoreRoot', ShowMoreInner);

const readExpanded = (node: {
  readonly props?: globalThis.Record<string, unknown> | undefined;
}) => {
  const state = node.props?.['accessibilityState'];
  return typeof state === 'object' && state !== null && 'expanded' in state
    ? state.expanded
    : undefined;
};

const runNative = <A>(
  body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost | TestDevice.TestDevice>,
) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );

test('native ix-accordion exposes expanded accessibility state and toggles on press', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(AccordionGallery, {});
      yield* TestHost.settle;

      const triggers = Locator.make('accordion triggers', (root) =>
        Locator.elements(root).filter(
          (node) =>
            node.props?.['accessibilityRole'] === 'button' &&
            node.props?.['aria-controls'] !== undefined,
        ),
      );
      const first = Locator.make('first accordion trigger', (root) =>
        Locator.elements(root)
          .filter(
            (node) =>
              node.props?.['accessibilityRole'] === 'button' &&
              node.props?.['aria-controls'] !== undefined,
          )
          .slice(0, 1),
      );
      const second = Locator.make('second accordion trigger', (root) =>
        Locator.elements(root)
          .filter(
            (node) =>
              node.props?.['accessibilityRole'] === 'button' &&
              node.props?.['aria-controls'] !== undefined,
          )
          .slice(1, 2),
      );

      expect(play.root.all(triggers).length).toBeGreaterThanOrEqual(7);
      expect(readExpanded(play.root.get(first))).toBe(true);
      expect(readExpanded(play.root.get(second))).toBe(false);

      yield* play.fire(second, 'press', {});
      yield* TestHost.settle;
      expect(readExpanded(play.root.get(first))).toBe(false);
      expect(readExpanded(play.root.get(second))).toBe(true);
    }),
  ));

test('native ix-collapsible-banner folds, dismisses, and restores', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(BannerGallery, {});
      yield* TestHost.settle;

      const firstToggle = Locator.make('first banner toggle', (root) =>
        Locator.elements(root)
          .filter(
            (node) =>
              node.props?.['accessibilityRole'] === 'button' &&
              node.props?.['aria-controls'] !== undefined,
          )
          .slice(0, 1),
      );
      const firstDismiss = Locator.make('first banner dismiss', (root) =>
        Locator.elements(root)
          .filter((node) => node.props?.['accessibilityLabel'] === 'Dismiss notice')
          .slice(0, 1),
      );
      const restore = Locator.make('restore button', (root) =>
        Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === 'Restore'),
      );

      expect(play.root.text()).toContain('state open');
      expect(readExpanded(play.root.get(firstToggle))).toBe(true);

      yield* play.fire(firstToggle, 'press', {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('state folded');
      expect(readExpanded(play.root.get(firstToggle))).toBe(false);

      yield* play.fire(firstDismiss, 'press', {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('state dismissed');
      expect(play.root.text()).toContain('Notice dismissed.');

      yield* play.fire(restore, 'press', {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('state open');
      expect(readExpanded(play.root.get(firstToggle))).toBe(true);
    }),
  ));

test('native ix-show-more toggles expanded accessibility state and button label', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(ShowMoreGallery, {});
      yield* TestHost.settle;

      const firstToggle = Locator.make('first show-more toggle', (root) =>
        Locator.elements(root)
          .filter(
            (node) =>
              node.props?.['accessibilityRole'] === 'button' &&
              node.props?.['aria-controls'] !== undefined,
          )
          .slice(0, 1),
      );

      expect(readExpanded(play.root.get(firstToggle))).toBe(false);
      expect(play.root.text()).toContain('Show more');

      yield* play.fire(firstToggle, 'press', {});
      yield* TestHost.settle;
      expect(readExpanded(play.root.get(firstToggle))).toBe(true);
      expect(play.root.text()).toContain('Show less');
    }),
  ));
