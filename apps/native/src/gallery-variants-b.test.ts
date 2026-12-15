import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryVariantsB } from '@/src/gallery-variants-b';

type Route = 'card-horizontal' | 'card-media' | 'card-stats' | 'checkbox-cards' | 'radio-cards';

// The gallery demo under the theme provider, as the native app mounts it.
const demo = (route: Route) => {
  const Inner = Native.component({
    name: `NativeVariantsB${route}`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryVariantsB(h)[route](),
  });
  return Native.component({
    name: `NativeVariantsBRoot${route}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
  });
};

/** The element with this accessibility label. */
const byLabel = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => n.props?.['accessibilityLabel'] === label),
  );

test('native horizontal card shows an icon tile beside each title and description', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(demo('card-horizontal'), {});
      for (const text of [
        'Database',
        'Postgres, unlimited storage',
        'Storage',
        'S3-compatible object store',
      ]) {
        expect(Locator.textOf(play.root.get(Locator.text(text)))).toBe(text);
      }
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

test('native media card shows the chip, title and read time for both cards', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(demo('card-media'), {});
      for (const text of [
        'Tutorial',
        'Getting Started',
        '5 min read',
        'Case Study',
        'Production Tips',
        '8 min read',
      ]) {
        expect(Locator.textOf(play.root.get(Locator.text(text)))).toBe(text);
      }
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

test('native stats cards show the label, figure and change for each stat', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(demo('card-stats'), {});
      for (const text of [
        'Revenue',
        '$24.5k',
        '+12%',
        'Users',
        '8,291',
        '+4%',
        'Orders',
        '1,429',
        '+8%',
        'Bounce',
        '42%',
        '-3%',
      ]) {
        expect(Locator.textOf(play.root.get(Locator.text(text)))).toBe(text);
      }
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

test('native checkbox card toggles when pressed anywhere on the card', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(demo('checkbox-cards'), {});
      const state = (label: string) => play.root.get(byLabel(label)).props?.['accessibilityState'];
      expect(state('Push Notifications')).toMatchObject({ checked: true });
      expect(state('Email Digest')).toMatchObject({ checked: false });
      yield* play.fire(byLabel('Email Digest'), 'press');
      yield* TestHost.settle;
      expect(state('Email Digest')).toMatchObject({ checked: true });
      yield* play.fire(byLabel('Push Notifications'), 'press');
      yield* TestHost.settle;
      expect(state('Push Notifications')).toMatchObject({ checked: false });
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

test('native radio card selects one card at a time when pressed', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(demo('radio-cards'), {});
      const state = (label: string) => play.root.get(byLabel(label)).props?.['accessibilityState'];
      expect(state('Credit Card')).toMatchObject({ checked: true });
      expect(state('PayPal')).toMatchObject({ checked: false });
      yield* play.fire(byLabel('PayPal'), 'press');
      yield* TestHost.settle;
      expect(state('PayPal')).toMatchObject({ checked: true });
      expect(state('Credit Card')).toMatchObject({ checked: false });
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
