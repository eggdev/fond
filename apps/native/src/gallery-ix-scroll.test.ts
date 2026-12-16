import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryIxScroll } from '@/src/gallery-ix-scroll';

const route = (name: 'ix-scroll-spy' | 'ix-sticky-header' | 'ix-hide-on-scroll') => {
  const Inner = Native.component({
    name: `NativeGalleryIxScrollInner-${name}`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({ init: () => null, update: {}, view: (h) => galleryIxScroll(h)[name]() });
  return Native.component({
    name: `NativeGalleryIxScrollRoot-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
  });
};

const run = <A>(
  body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost | TestDevice.TestDevice>,
) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );

const withProp = (name: string, key: string, value: unknown) =>
  Locator.make(name, (root) =>
    Locator.elements(root).filter((node) => node.props?.[key] === value),
  );

const labelled = (label: string) => withProp(label, 'accessibilityLabel', label);

const isSelected = (state: unknown) =>
  typeof state === 'object' && state !== null && 'selected' in state && state.selected === true;

const isExpanded = (state: unknown) =>
  typeof state === 'object' && state !== null && 'expanded' in state && state.expanded === true;

test('native ix-scroll-spy tracks active section and updates on press', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-scroll-spy'), {});
      yield* TestHost.settle;

      expect(isSelected(play.root.get(labelled('Overview')).props?.['accessibilityState'])).toBe(
        true,
      );
      expect(play.root.text()).toContain('Active: spy-overview');

      yield* play.fire(labelled('Pricing'), 'press');
      yield* TestHost.settle;

      expect(isSelected(play.root.get(labelled('Pricing')).props?.['accessibilityState'])).toBe(
        true,
      );
      expect(isSelected(play.root.get(labelled('Overview')).props?.['accessibilityState'])).toBe(
        false,
      );
      expect(play.root.text()).toContain('Active: spy-pricing');
    }),
  ));

test('native ix-sticky-header condenses when scrolled past threshold', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-sticky-header'), {});
      yield* TestHost.settle;

      const header = withProp('sticky header', 'accessibilityRole', 'header');
      const scroller = Locator.make('sticky scroller', (root) =>
        Locator.elements(root).filter(
          (node) =>
            node.props?.['accessibilityLabel'] === 'Inspection notes' &&
            node.props?.['accessibilityRole'] !== 'header',
        ),
      );

      expect(isExpanded(play.root.get(header).props?.['accessibilityState'])).toBe(true);

      yield* play.fire(scroller, 'scroll', {
        x: 0,
        y: 120,
        contentWidth: 320,
        contentHeight: 800,
        width: 320,
        height: 260,
      });
      yield* TestHost.settle;

      expect(isExpanded(play.root.get(header).props?.['accessibilityState'])).toBe(false);
    }),
  ));

test('native ix-hide-on-scroll hides on scroll down and reveals on scroll up', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-hide-on-scroll'), {});
      yield* TestHost.settle;

      const bar = Locator.make('hide bar', (root) =>
        Locator.elements(root).filter(
          (node) => node.props?.['importantForAccessibility'] !== undefined,
        ),
      );
      const scroller = labelled('Inspection notes');

      expect(play.root.get(bar).props?.['accessibilityElementsHidden']).toBe(false);

      yield* play.fire(scroller, 'scroll', {
        x: 0,
        y: 60,
        contentWidth: 320,
        contentHeight: 800,
        width: 320,
        height: 240,
      });
      yield* TestHost.settle;
      expect(play.root.get(bar).props?.['accessibilityElementsHidden']).toBe(true);

      yield* play.fire(scroller, 'scroll', {
        x: 0,
        y: 40,
        contentWidth: 320,
        contentHeight: 800,
        width: 320,
        height: 240,
      });
      yield* TestHost.settle;
      expect(play.root.get(bar).props?.['accessibilityElementsHidden']).toBe(false);
    }),
  ));
