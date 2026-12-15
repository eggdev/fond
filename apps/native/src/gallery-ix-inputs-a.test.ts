import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryIxInputsA } from '@/src/gallery-ix-inputs-a';

const route = (name: 'ix-floating-label' | 'ix-inline-validation' | 'ix-expanding-search') => {
  const Inner = Native.component({
    name: `NativeGalleryIxInputsAInner-${name}`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({ init: () => null, update: {}, view: (h) => galleryIxInputsA(h)[name]() });
  return Native.component({
    name: `NativeGalleryIxInputsARoot-${name}`,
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

test('native ix-floating-label tracks input value, character count, and disabled state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-floating-label'), {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('We never share it');
      expect(play.root.text()).toContain('3 / 20');
      expect(play.root.text()).toContain('That code has expired');

      yield* play.fire(labelled('Display name'), 'input', { value: 'Grace' });
      expect(play.root.text()).toContain('5 / 20');

      const locked = play.root.get(labelled('Workspace'));
      expect(locked.props?.['editable']).toBe(false);
    }),
  ));

test('native ix-inline-validation reports errors on blur and clears once valid', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-inline-validation'), {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('We never share your email.');

      yield* play.fire(labelled('Email'), 'blur');
      expect(play.root.text()).toContain('Enter your email address.');

      yield* play.fire(labelled('Email'), 'input', { value: 'ada@example.com' });
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Enter your email address.');

      yield* play.fire(labelled('Username'), 'input', { value: 'ad' });
      yield* play.fire(labelled('Username'), 'blur');
      expect(play.root.text()).toContain('Usernames need at least three characters');

      yield* play.fire(labelled('Username'), 'input', { value: 'ada' });
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Usernames need at least three characters');
    }),
  ));

test('native ix-expanding-search expands on press, edits query, and clears on Clear search', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-expanding-search'), {});
      yield* TestHost.settle;

      const trigger = labelled('Search projects');
      expect(play.root.get(trigger).props?.['accessibilityRole']).toBe('button');
      yield* play.fire(trigger, 'press');
      yield* TestHost.settle;

      expect(play.root.get(labelled('Search projects')).props?.['accessibilityRole']).toBe(
        'search',
      );
      yield* play.fire(labelled('Search projects'), 'input', { value: 'tokens' });
      expect(play.root.get(labelled('Search projects')).props?.['value']).toBe('tokens');

      expect(play.root.text()).toContain('7');
      const clearButtons = play.root.all(labelled('Clear search'));
      expect(clearButtons).toHaveLength(2);
      yield* play.fire(
        Locator.make('first clear', (root) =>
          Locator.elements(root)
            .filter((node) => node.props?.['accessibilityLabel'] === 'Clear search')
            .slice(0, 1),
        ),
        'press',
      );
      expect(play.root.get(labelled('Search projects')).props?.['value']).toBe('');
    }),
  ));
