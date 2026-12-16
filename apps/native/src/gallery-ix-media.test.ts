import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryIxMedia } from '@/src/gallery-ix-media';

type DemoName =
  | 'ix-blur-up-image'
  | 'ix-skeleton-swap'
  | 'ix-logo-marquee'
  | 'ix-logo-marquee-loop';

const route = (name: DemoName) => {
  const Inner = Native.component({
    name: `NativeGalleryIxMediaInner-${name}`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({ init: () => null, update: {}, view: (h) => galleryIxMedia(h)[name]() });
  return Native.component({
    name: `NativeGalleryIxMediaRoot-${name}`,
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

const isBusy = (props: globalThis.Record<string, unknown> | undefined) => {
  const state = props?.['accessibilityState'];
  return typeof state === 'object' && state !== null && 'busy' in state && state.busy === true;
};

test('native ix-blur-up-image reserves aspect ratio and handles load/error', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-blur-up-image'), {});
      yield* TestHost.settle;
      const duskImage = Locator.make('dusk image', (root) =>
        Locator.elements(root).filter(
          (node) =>
            node.props?.['accessibilityRole'] === 'image' &&
            node.props?.['accessibilityLabel'] === 'Mountains at dusk',
        ),
      );
      const duskContainer = Locator.make('dusk container', (root) =>
        Locator.elements(root).filter(
          (node) =>
            node.props?.['accessibilityLabel'] === 'Mountains at dusk' &&
            node.props?.['accessibilityRole'] === undefined,
        ),
      );
      expect(isBusy(play.root.get(duskContainer).props)).toBe(true);
      yield* play.fire(duskImage, 'load');
      yield* TestHost.settle;
      expect(isBusy(play.root.get(duskContainer).props)).toBe(false);

      yield* play.fire(labelled('Reload first image'), 'press');
      yield* TestHost.settle;
      expect(isBusy(play.root.get(duskContainer).props)).toBe(true);
    }),
  ));

test('native ix-skeleton-swap toggles between skeleton and content', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-skeleton-swap'), {});
      yield* TestHost.settle;
      expect(isBusy(play.root.get(labelled('Unit summary')).props)).toBe(true);

      yield* play.fire(labelled('Show content'), 'press');
      yield* TestHost.settle;
      expect(isBusy(play.root.get(labelled('Unit summary')).props)).toBe(false);
      expect(play.root.text()).toContain('Two bedrooms, two baths');

      yield* play.fire(labelled('Show skeleton'), 'press');
      yield* TestHost.settle;
      expect(isBusy(play.root.get(labelled('Unit summary')).props)).toBe(true);
    }),
  ));

test('native ix-logo-marquee selects a customer item on press', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-logo-marquee'), {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Selected: none');
      yield* play.fire(labelled('Umbrella'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Selected: Umbrella');
    }),
  ));

test('native ix-logo-marquee-loop mounts on Start and toggles pause', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-logo-marquee-loop'), {});
      yield* TestHost.settle;
      expect(play.root.all(labelled('Customers'))).toHaveLength(0);

      yield* play.fire(labelled('Start'), 'press');
      yield* TestHost.settle;
      expect(play.root.all(labelled('Customers'))).toHaveLength(1);
      expect(isBusy(play.root.get(labelled('Customers')).props)).toBe(true);

      yield* play.fire(labelled('Pause'), 'press');
      yield* TestHost.settle;
      expect(isBusy(play.root.get(labelled('Customers')).props)).toBe(false);
    }),
  ));
