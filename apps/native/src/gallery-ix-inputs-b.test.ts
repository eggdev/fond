import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryIxInputsB } from '@/src/gallery-ix-inputs-b';

type DemoKey = 'ix-tag-input' | 'ix-otp-input' | 'ix-password-strength';

const route = (name: DemoKey) => {
  const Inner = Native.component({
    name: `NativeGalleryIxInputsBInner-${name}`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({ init: () => null, update: {}, view: (h) => galleryIxInputsB(h)[name]() });
  return Native.component({
    name: `NativeGalleryIxInputsBRoot-${name}`,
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

test('native ix-tag-input adds, rejects duplicates, and deletes via remove button and Backspace', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-tag-input'), {});
      yield* TestHost.settle;

      expect(play.root.text()).toContain('Topics: Design, Motion, Layout, Typography');

      // Add a tag via comma separator.
      yield* play.fire(labelled('Topics'), 'input', { value: 'Color,' });
      expect(play.root.text()).toContain('Topics: Design, Motion, Layout, Typography, Color');

      // Remove a chip via its button.
      yield* play.fire(labelled('Remove Motion'), 'press');
      expect(play.root.text()).toContain('Topics: Design, Layout, Typography, Color');

      // Backspace twice on empty input arms then removes the last chip.
      yield* play.fire(labelled('Topics'), 'keyPress', { key: 'Backspace' });
      expect(play.root.text()).toContain('Color selected, press Backspace again to remove it.');
      yield* play.fire(labelled('Topics'), 'keyPress', { key: 'Backspace' });
      expect(play.root.text()).toContain('Topics: Design, Layout, Typography');

      // Max limit on Limited field.
      yield* play.fire(labelled('Limited'), 'input', { value: 'three, four, five,' });
      expect(play.root.text()).toContain('4 / 4');
      expect(play.root.text()).toContain('That is the limit of 4 tags');
    }),
  ));

test('native ix-otp-input supports code entry, error/success completion, and clear', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-otp-input'), {});
      yield* TestHost.settle;

      expect(play.root.text()).toContain('Enter the 6-digit code');

      yield* play.fire(labelled('Verification code'), 'input', { value: '999999' });
      expect(play.root.text()).toContain('That code did not match');

      yield* play.fire(labelled('Clear'), 'press');
      expect(play.root.text()).toContain('Enter the 6-digit code');

      yield* play.fire(labelled('Verification code'), 'input', { value: '123456' });
      expect(play.root.text()).toContain('Code accepted');
    }),
  ));

test('native ix-password-strength updates progressbar value, checklist, and visibility toggle', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-password-strength'), {});
      yield* TestHost.settle;

      const meter = labelled('Password strength');
      const input = labelled('Password');

      expect(play.root.get(input).props?.['secureTextEntry']).toBe(true);
      expect(play.root.get(meter).props?.['accessibilityValue']).toEqual({
        min: 0,
        max: 4,
        now: 0,
        text: 'Empty',
      });

      yield* play.fire(labelled('Show password'), 'press');
      expect(play.root.get(input).props?.['secureTextEntry']).toBe(false);

      yield* play.fire(input, 'input', { value: 'password1234' });
      expect(play.root.get(meter).props?.['accessibilityValue']).toEqual({
        min: 0,
        max: 4,
        now: 1,
        text: 'Weak',
      });
      expect(play.root.text()).toContain('Commonly guessed');

      yield* play.fire(input, 'input', { value: 'Tr0ub4dor&Horse!' });
      expect(play.root.get(meter).props?.['accessibilityValue']).toEqual({
        min: 0,
        max: 4,
        now: 4,
        text: 'Strong',
      });
      expect(play.root.text()).toContain('All requirements met.');
    }),
  ));
