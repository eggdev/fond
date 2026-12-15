import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { textFlip } from '@repo/design-system/ui/native/text-flip';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as ShimmeringTextOptions from '@repo/design-system/ui/shimmering-text-options';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryTextEffects, initialCode } from '@/src/gallery-text-effects';

type Name = 'scramble-text' | 'shimmering-text' | 'text-flip';

const route = (name: Name) => {
  const Inner = Native.component({
    name: `TextEffectsInner-${name}`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({ init: () => null, update: {}, view: (h) => galleryTextEffects(h)[name]() });
  return Native.component({
    name: `TextEffectsRoot-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
  });
};

const withProp = (name: string, key: string, value: unknown) =>
  Locator.make(name, (root) =>
    Locator.elements(root).filter((node) => node.props?.[key] === value),
  );
const labelled = (label: string) => withProp(label, 'accessibilityLabel', label);

const run = (
  effect: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost | TestDevice.TestDevice>,
) =>
  Effect.runPromise(
    Effect.scoped(effect).pipe(
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ) as Effect.Effect<void>,
  );

test('native gallery exposes the three text effect routes', () => {
  const Probe = Native.component({
    name: 'TextEffectsKeys',
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => h.text.children(Object.keys(galleryTextEffects(h)).join(',')),
  });
  const Wrapper = Native.component({
    name: 'TextEffectsKeysRoot',
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Probe(h, {}) }),
  });
  return run(
    Effect.gen(function* () {
      const play = yield* Play.make(Wrapper, {});
      expect(play.root.text()).toBe('scramble-text,shimmering-text,text-flip');
    }),
  );
});

test('native scramble text labels the real code, starts as noise and settles', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('scramble-text'), {});
      const code = labelled(initialCode);
      const shown = () => Locator.textOf(play.root.get(code));
      expect(play.root.get(code).props?.['accessibilityLiveRegion']).toBe('polite');
      expect(shown()).toHaveLength(initialCode.length);
      expect(shown()).not.toBe(initialCode);
      yield* Effect.sleep(900);
      yield* TestHost.settle;
      expect(shown()).toBe(initialCode);
    }),
  ));

test('native scramble text replays when Regenerate is pressed', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('scramble-text'), {});
      yield* Effect.sleep(900);
      yield* TestHost.settle;
      yield* play.fire(labelled('Regenerate'), 'press');
      yield* TestHost.settle;
      const scrambling = Locator.make('scrambling code', (root) =>
        Locator.elements(root).filter(
          (node) => node.props?.['accessibilityLiveRegion'] === 'polite',
        ),
      );
      const label = String(play.root.get(scrambling).props?.['accessibilityLabel']);
      expect(label).not.toBe(initialCode);
      expect(Locator.textOf(play.root.get(scrambling))).toHaveLength(label.length);
      yield* Effect.sleep(900);
      yield* TestHost.settle;
      expect(Locator.textOf(play.root.get(scrambling))).toBe(label);
    }),
  ));

test('native shimmering text keeps its label and moves a band of light over the letters', () => {
  expect(ShimmeringTextOptions.shimmerIntensity(0, 0, 0.0626, 0.66)).toBe(0);
  expect(ShimmeringTextOptions.shimmerIntensity(0, 5.27, 0.0626, 0.66)).toBeCloseTo(1, 1);
  expect(ShimmeringTextOptions.shimmerIntensity(14, 5, 0.0626, 0.66)).toBe(0);
  const peak = Locator.make('peak letters', (root) =>
    Locator.elements(root).filter((node) => typeof node.props?.['opacity'] === 'number'),
  );
  return run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('shimmering-text'), {});
      expect(play.root.get(labelled('Shimmering Text'))).toBeDefined();
      const opacities = () => play.root.all(peak).map((node) => Number(node.props?.['opacity']));
      expect(opacities()).toHaveLength(15);
      yield* Effect.sleep(400);
      yield* TestHost.settle;
      expect(Math.max(...opacities())).toBeGreaterThan(0);
    }),
  );
});

const Flip = (reducedMotion: boolean) => {
  const Inner = Native.component({
    name: `FlipInner-${reducedMotion}`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) =>
      textFlip(h, {
        key: 'flip',
        prefix: 'I am a',
        words: ['Ann', 'Bo'],
        interval: 400,
        reducedMotion,
      }),
  });
  return Native.component({
    name: `FlipRoot-${reducedMotion}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
  });
};
const wordText = (play: { readonly root: { readonly text: () => string } }) => play.root.text();

test('native text flip labels its sentence, swaps words and holds still under reduced motion', () => {
  const sentence = labelled('I am a Ann, Bo');
  return run(
    Effect.gen(function* () {
      const play = yield* Play.make(Flip(false), {});
      expect(play.root.get(sentence)).toBeDefined();
      expect(wordText(play)).toBe('I am aAnn');
      const seen = new Set<string>();
      for (let i = 0; i < 40 && !seen.has('I am aBo'); i++) {
        yield* Effect.sleep(50);
        yield* TestHost.settle;
        seen.add(wordText(play));
      }
      expect(seen.has('I am aBo')).toBe(true);
      const still = yield* Play.make(Flip(true), {});
      yield* Effect.sleep(900);
      yield* TestHost.settle;
      expect(wordText(still)).toBe('I am aAnn');
    }),
  );
});
