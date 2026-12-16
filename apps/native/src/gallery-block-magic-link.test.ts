import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as CopyState from '@repo/design-system/ui/copy-state';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockMagicLink } from '@/src/gallery-block-magic-link';

const Inner = Native.component({
  name: 'NativeMagicLinkInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockMagicLink(h)['block-magic-link'](),
});

const Root = Native.component({
  name: 'NativeMagicLinkTest',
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

const byRole = (role: string) =>
  Locator.make(`role:${role}`, (root) =>
    Locator.elements(root).filter((n) => n.props?.['accessibilityRole'] === role),
  );

const wait = (ms: number) =>
  Effect.gen(function* () {
    yield* TestClock.adjust(`${ms} millis`);
    yield* TestHost.settle;
  });

test('native magic link checks the address, sends the link and copies the subject', async () => {
  let copied = '';
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Sign in without a password');

      yield* play.fire(labelled('Email me a sign-in link'), 'press');
      expect(play.root.text()).toContain('Enter your work email.');

      yield* play.fire(labelled('Work email'), 'input', { value: 'alex@gmial.com' });
      yield* play.fire(labelled('Email me a sign-in link'), 'press');
      expect(play.root.text()).toContain('alex@gmail.com');
      expect(play.root.text()).toContain('Tap the button again to keep what you typed.');

      yield* play.fire(labelled('alex@gmail.com'), 'press');
      yield* play.fire(labelled('Email me a sign-in link'), 'press');
      yield* wait(600);
      expect(play.root.text()).toContain('Check your inbox');
      expect(play.root.text()).toContain('Resend in 30 s');
      // Gallery passes no onOpenMail handler, so the native mail button stays hidden.
      expect(play.root.all(labelled('Open your mail app'))).toHaveLength(0);

      yield* play.fire(labelled('Copy the subject'), 'press');
      expect(copied).toBe('Your Fernhill sign-in link');
      expect(play.root.text()).toContain('Copied');

      yield* play.fire(labelled('Use a different email'), 'press');
      expect(play.root.text()).toContain('Sign in without a password');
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

test('native magic link shows pending resend, refused resend alert, stale-error clear, and copy failure', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(labelled('Work email'), 'input', { value: 'ada@example.com' });
      yield* play.fire(labelled('Email me a sign-in link'), 'press');
      yield* wait(600);
      expect(play.root.text()).toContain('We have no account for that address.');

      // Editing away hides the stale server refusal.
      yield* play.fire(labelled('Work email'), 'input', { value: 'limit@acme.test' });
      expect(play.root.text()).not.toContain('We have no account for that address.');

      yield* play.fire(labelled('Email me a sign-in link'), 'press');
      yield* wait(600);
      expect(play.root.text()).toContain('Check your inbox');

      yield* play.fire(labelled('Copy the subject'), 'press');
      expect(play.root.text()).toContain('Copy failed. Try again.');

      for (let second = 0; second < 30; second += 1) {
        yield* wait(1000);
      }
      yield* play.fire(labelled('Resend link'), 'press');
      const resendBtn = play.root.get(labelled('Resend link'));
      expect(resendBtn.props?.['accessibilityState']).toEqual({ disabled: true, busy: true });
      expect(play.root.all(byRole('progressbar')).length).toBeGreaterThan(0);

      yield* wait(600);
      const alert = play.root
        .all(byRole('alert'))
        .find((node) => Locator.textOf(node).includes('Too many links sent to that address.'));
      expect(alert).toBeDefined();
    }).pipe(
      Effect.scoped,
      Effect.provide(
        Layer.mergeAll(
          TestHost.layer(),
          TestClock.layer(),
          TestDevice.layer('ios'),
          Layer.succeed(CopyState.DeviceClipboard, () =>
            Promise.reject(new Error('Clipboard unavailable')),
          ),
        ),
      ),
    ),
  );
});
