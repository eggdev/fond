import { expect, test } from 'bun:test';

import { OtpInput } from '@repo/design-system/ui/web/internal/input-otp-input';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBlockTwoFactorSetup } from '@/src/gallery-block-two-factor-setup';

const Demo = Html.component({
  name: 'BlockTwoFactorSetupTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockTwoFactorSetup(h)['block-two-factor-setup'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const button = (name: string) => HtmlLocator.role('button', { name });
const CODE = 'Six-digit code from your authenticator app';
const wait = (ms: number) =>
  Effect.gen(function* () {
    yield* TestClock.adjust(`${ms} millis`);
    yield* TestHost.settle;
  });

test('web two-factor setup checks the code with the server, then turns two-factor on', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Two-factor sign-in');
      expect(play.root.text()).toContain('FHLC 7Q2M WX4K RZTA');

      yield* play.click(button('Continue'));
      expect(play.root.text()).toContain('Enter the code from the app');
      yield* play.expect(HtmlLocator.role('textbox', { name: CODE })).toExist();

      yield* play.click(button('Confirm code'));
      expect(play.root.text()).toContain('Enter all six digits.');

      yield* play.mounted(OtpInput, { _tag: 'Changed', value: '111111' });
      yield* play.mounted(OtpInput, { _tag: 'Completed', value: '111111' });
      expect(play.root.get(button('Confirm code')).attrs?.['aria-busy']).toBe('true');
      yield* wait(700);
      expect(play.root.text()).toContain('That code did not match.');

      yield* play.mounted(OtpInput, { _tag: 'Changed', value: '482913' });
      yield* play.mounted(OtpInput, { _tag: 'Completed', value: '482913' });
      yield* wait(700);
      expect(play.root.text()).toContain('Save your backup codes');

      const turnOn = button('Turn on two-factor');
      expect(play.root.get(turnOn).attrs).toHaveProperty('disabled');
      yield* play.click(HtmlLocator.role('checkbox'));
      expect(play.root.get(turnOn).attrs).not.toHaveProperty('disabled');

      yield* play.click(button('Back'));
      yield* play.mounted(OtpInput, { _tag: 'Changed', value: '48291' });
      expect(play.root.text()).not.toContain('Code accepted.');
      yield* play.mounted(OtpInput, { _tag: 'Changed', value: '482913' });
      yield* play.mounted(OtpInput, { _tag: 'Completed', value: '482913' });
      expect(play.root.text()).toContain('Save your backup codes');
      yield* play.click(turnOn);
      expect(play.root.get(turnOn).attrs?.['aria-busy']).toBe('true');
      yield* wait(700);
      expect(play.root.text()).toContain('We could not turn on two-factor. Try again.');
      yield* play.click(turnOn);
      yield* wait(700);
      expect(play.root.text()).toContain('Two-factor sign-in is on');
      expect(play.root.text()).toContain('Backup codes left: 10');
    }),
  ));

test('web two-factor setup copies the setup key, then says Copy again', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  let copied = '';
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      clipboard: {
        writeText: (value: string) => {
          copied = value;
          return Promise.resolve();
        },
      },
    },
  });
  try {
    await run(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Demo, {});
        yield* play.click(button('Copy'));
        yield* TestHost.settle;
        expect(copied).toBe('FHLC7Q2MWX4KRZTA');
        expect(play.root.text()).toContain('Copied');
        yield* wait(1800);
        expect(play.root.text()).not.toContain('Copied');
      }),
    );
  } finally {
    if (original) {
      Object.defineProperty(globalThis, 'navigator', original);
    }
  }
});

test('web two-factor setup shows its loading and error states', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(Locator.all(play.root.container, HtmlLocator.role('alert')).length).toBe(1);
      expect(Locator.all(play.root.container, Locator.attr('aria-busy', 'true')).length).toBe(1);
      expect(play.root.text()).toContain('We could not make a setup key.');
      expect(play.root.get(button('Try again'))).toBeDefined();
    }),
  ));
