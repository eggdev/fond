import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as CopyState from '@repo/design-system/ui/copy-state';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockTwoFactorSetup } from '@/src/gallery-block-two-factor-setup';

const Inner = Native.component({
  name: 'NativeTwoFactorSetupInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockTwoFactorSetup(h)['block-two-factor-setup'](),
});

const Root = Native.component({
  name: 'NativeTwoFactorSetupTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']).startsWith(label)),
  );

const otpInput = Locator.make('otp', (root) =>
  Locator.elements(root).filter((n) => n.tag === 'input'),
);
const wait = (ms: number) =>
  Effect.gen(function* () {
    yield* TestClock.adjust(`${ms} millis`);
    yield* TestHost.settle;
  });

test('native two-factor setup copies the key, checks the code with the server and turns on', async () => {
  let copied = '';
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Two-factor sign-in');
      expect(play.root.text()).toContain('FHLC 7Q2M WX4K RZTA');

      yield* play.fire(labelled('Copy'), 'press');
      expect(play.root.text()).toContain('Copied');
      expect(copied).toBe('FHLC7Q2MWX4KRZTA');
      yield* wait(1800);
      expect(play.root.text()).not.toContain('Copied');

      yield* play.fire(labelled('Continue'), 'press');
      expect(play.root.text()).toContain('Enter the code from the app');

      yield* play.fire(otpInput, 'input', { value: '111111' });
      yield* wait(700);
      expect(play.root.text()).toContain('That code did not match.');

      yield* play.fire(otpInput, 'input', { value: '' });
      yield* play.fire(otpInput, 'input', { value: '482913' });
      yield* wait(700);
      expect(play.root.text()).toContain('Save your backup codes');

      yield* play.fire(labelled('I saved these codes somewhere safe'), 'press');
      yield* play.fire(labelled('Turn on two-factor'), 'press');
      expect(
        play.root.get(labelled('Turn on two-factor')).props?.['accessibilityState'],
      ).toMatchObject({ busy: true });
      yield* wait(700);
      yield* play.fire(labelled('Turn on two-factor'), 'press');
      yield* wait(700);
      expect(play.root.text()).toContain('Two-factor sign-in is on');
    }).pipe(
      Effect.scoped,
      Effect.provide(
        Layer.mergeAll(
          TestHost.layer(),
          TestClock.layer(),
          TestDevice.layer('ios'),
          Layer.succeed(CopyState.DeviceClipboard, (value: string) => {
            copied = value;
            return Promise.resolve();
          }),
        ),
      ),
    ),
  );
});
