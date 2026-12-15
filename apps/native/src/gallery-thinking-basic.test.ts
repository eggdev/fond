import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as ThinkingReasoningState from '@repo/design-system/ui/thinking-reasoning-state';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryThinkingBasic } from '@/src/gallery-thinking-basic';

const demo = (route: 'thinking-indicator' | 'thinking-state' | 'thinking-reasoning') => {
  const Inner = Native.component({
    name: `Thinking${route}`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryThinkingBasic(h)[route](),
  });
  return Native.component({
    name: `ThinkingRoot${route}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
  });
};

const layers = Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'), TestClock.layer());

const byLabel = (label: string): Locator.Locator =>
  Locator.make(`label ${label}`, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

test('native thinking-indicator renders and rotates words on schedule', () =>
  Effect.runPromise(
    Effect.gen(function* () {
      const p = yield* Play.make(demo('thinking-indicator'), {});
      expect(p.root.all(Locator.text('Thinking')).length).toBe(1);
      expect(p.root.all(Locator.text('Searching')).length).toBe(1);
      yield* TestClock.adjust('2600 millis');
      expect(p.root.all(Locator.text('Reading the docs')).length).toBe(1);
      yield* TestClock.adjust('1500 millis');
      expect(p.root.all(Locator.text('Planning')).length).toBe(1);
    }).pipe(Effect.scoped, Effect.provide(layers)) as Effect.Effect<void, never, never>,
  ));

test('native thinking-state renders its label', () =>
  Effect.runPromise(
    Effect.gen(function* () {
      const p = yield* Play.make(demo('thinking-state'), {});
      expect(p.root.all(Locator.text('Thinking')).length).toBe(1);
    }).pipe(Effect.scoped, Effect.provide(layers)) as Effect.Effect<void, never, never>,
  ));

test('native thinking-reasoning reveals, collapses, and toggles its sentences', () =>
  Effect.runPromise(
    Effect.gen(function* () {
      const p = yield* Play.make(demo('thinking-reasoning'), {});
      const firstSentence = ThinkingReasoningState.sampleSentences[0] ?? '';
      expect(p.root.all(Locator.text('Thought for 5s')).length).toBe(1);
      expect(p.root.all(Locator.text(firstSentence)).length).toBe(0);

      yield* p.fire(byLabel('Toggle thought'), 'press');
      for (const sentence of ThinkingReasoningState.sampleSentences) {
        expect(p.root.all(Locator.text(sentence)).length).toBe(1);
      }

      yield* p.fire(byLabel('Toggle thought'), 'press');
      expect(p.root.all(Locator.text(firstSentence)).length).toBe(0);
    }).pipe(Effect.scoped, Effect.provide(layers)) as Effect.Effect<void, never, never>,
  ));
