import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockLogin } from '@/src/gallery-block-login';

const Inner = Native.component({
  name: 'NativeLoginInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockLogin(h)['block-login'](),
});

const Root = Native.component({
  name: 'NativeLoginTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

/** The first match: the gallery stacks the layouts in order, code first. */
const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root)
      .filter((n) => String(n.props?.['accessibilityLabel']) === label)
      .slice(0, 1),
  );
const input = (placeholder: string) =>
  Locator.make(placeholder, (root) =>
    Locator.elements(root)
      .filter((n) => n.props?.['placeholder'] === placeholder)
      .slice(0, 1),
  );
/** The n-th match, for the password layout's fields under the code layout's. */
const nth = (n: number, keep: (props: globalThis.Record<string, unknown>) => boolean) =>
  Locator.make(`match ${n}`, (root) =>
    Locator.elements(root)
      .filter((node) => keep(node.props ?? {}))
      .slice(n, n + 1),
  );
const otp = Locator.make('otp', (root) =>
  Locator.elements(root)
    .filter((n) => n.tag === 'input' && n.props?.['maxLength'] === 6)
    .slice(0, 1),
);
const wait = (ms: number) =>
  Effect.gen(function* () {
    yield* TestClock.adjust(`${ms} millis`);
    yield* TestHost.settle;
  });

test('native login sends a code, counts the resend wait down and signs in', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Welcome back');
      expect(play.root.text()).toContain('Create your account');

      yield* play.fire(labelled('Continue'), 'press');
      expect(play.root.text()).toContain('Enter your work email.');
      yield* play.fire(input('name@example.com'), 'input', { value: 'ada@' });
      yield* play.fire(labelled('Continue'), 'press');
      expect(play.root.text()).toContain('Add the @ and the domain');

      yield* play.fire(input('name@example.com'), 'input', { value: 'ada@fernhill.org' });
      yield* play.fire(labelled('Continue'), 'press');
      yield* wait(600);
      expect(play.root.text()).toContain('Check your email');
      expect(play.root.text()).toContain('ada@fernhill.org');
      expect(play.root.text()).toContain('Resend in 30 s');
      yield* wait(1000);
      expect(play.root.text()).toContain('Resend in 29 s');

      yield* play.fire(otp, 'input', { value: '111111' });
      yield* wait(600);
      expect(play.root.text()).toContain('That code does not match.');

      yield* play.fire(otp, 'input', { value: '' });
      yield* play.fire(otp, 'input', { value: '204816' });
      yield* wait(600);
      expect(play.root.text()).toContain('You are signed in');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});

test('native login shows the server refusing a wrong password', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(
        nth(1, (props) => props['placeholder'] === 'name@example.com'),
        'input',
        { value: 'ada@fernhill.org' },
      );
      yield* play.fire(
        nth(0, (props) => props['secureTextEntry'] === true),
        'input',
        {
          value: 'wrongpass',
        },
      );
      yield* play.fire(labelled('Sign in'), 'press');
      yield* wait(600);
      expect(play.root.text()).toContain(
        'That email and password do not match. Check them and try again.',
      );
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});

/** The text inputs of the page in order; sign-up's four are the last. */
const inputFromEnd = (back: number) =>
  Locator.make(`input ${back} from the end`, (root) => {
    const inputs = Locator.elements(root).filter((node) => node.tag === 'input');
    return inputs.slice(inputs.length - back, inputs.length - back + 1);
  });

test('native sign-up shows pending until the server makes the account', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(inputFromEnd(4), 'input', { value: 'Ada Lovelace' });
      yield* play.fire(inputFromEnd(2), 'input', { value: 'ada@fernhill.org' });
      yield* play.fire(inputFromEnd(1), 'input', { value: 'long enough' });
      yield* play.fire(
        labelled('I accept the terms of service and the data processing agreement.'),
        'press',
      );
      yield* play.fire(labelled('Create account'), 'press');
      expect(play.root.get(labelled('Create account')).props?.['accessibilityState']).toMatchObject(
        { busy: true },
      );
      yield* wait(600);
      expect(play.root.text()).toContain('Your account is ready');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});
