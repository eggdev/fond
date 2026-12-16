import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryIxCards } from '@/src/gallery-ix-cards';

const route = (name: 'ix-snap-carousel' | 'ix-swipe-deck' | 'ix-poll-results') => {
  const Inner = Native.component({
    name: `NativeGalleryIxCardsInner-${name}`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({ init: () => null, update: {}, view: (h) => galleryIxCards(h)[name]() });
  return Native.component({
    name: `NativeGalleryIxCardsRoot-${name}`,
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

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

const firstLabelled = (label: string) =>
  Locator.make(`first ${label}`, (root) =>
    Locator.elements(root)
      .filter((node) => node.props?.['accessibilityLabel'] === label)
      .slice(0, 1),
  );

const stateOf = (
  node: { readonly props?: globalThis.Record<string, unknown> | undefined } | undefined,
) => {
  const state = node?.props?.['accessibilityState'];
  return typeof state === 'object' && state !== null
    ? (state as globalThis.Record<string, unknown>)
    : undefined;
};

test('native ix-snap-carousel moves between slides with next, dot, and previous presses', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-snap-carousel'), {});
      yield* TestHost.settle;
      expect(stateOf(play.root.get(firstLabelled('Go to slide 1')))?.['selected']).toBe(true);
      yield* play.fire(firstLabelled('Next slide'), 'press');
      yield* TestHost.settle;
      expect(stateOf(play.root.get(firstLabelled('Go to slide 2')))?.['selected']).toBe(true);
      yield* play.fire(firstLabelled('Go to slide 4'), 'press');
      yield* TestHost.settle;
      expect(stateOf(play.root.get(firstLabelled('Go to slide 4')))?.['selected']).toBe(true);
      yield* play.fire(firstLabelled('Previous slide'), 'press');
      yield* TestHost.settle;
      expect(stateOf(play.root.get(firstLabelled('Go to slide 3')))?.['selected']).toBe(true);
    }),
  ));

test('native ix-swipe-deck supports keep, skip, undo, and reset presses', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-swipe-deck'), {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('5 left');
      yield* play.fire(labelled('Keep'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('4 left');
      yield* play.fire(labelled('Skip'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('3 left');
      yield* play.fire(labelled('Undo'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('4 left');
      yield* play.fire(labelled('Reset'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('5 left');
    }),
  ));

test('native ix-poll-results reveals percentages and disables options after voting', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-poll-results'), {});
      yield* TestHost.settle;
      yield* play.fire(labelled('Lobby'), 'press');
      yield* TestHost.settle;
      const voted = play.root.get(labelled('Lobby, 13%'));
      expect(stateOf(voted)?.['selected']).toBe(true);
      expect(stateOf(voted)?.['disabled']).toBe(true);
      expect(play.root.text()).toContain('324 votes');
    }),
  ));
