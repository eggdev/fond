import { expect, test } from 'bun:test';

import type { BlockLoginOptions } from '@repo/design-system/ui/block-login-options';
import { blockLogin } from '@repo/design-system/ui/web/block-login';
import { OtpInput } from '@repo/design-system/ui/web/internal/input-otp-input';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBlockLogin } from '@/src/gallery-block-login';

const Demo = Html.component({
  name: 'BlockLoginTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockLogin(h)['block-login'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

/** The first match: the gallery stacks the layouts in order, code first. */
const first = (locator: Locator.Locator) =>
  Locator.make('first', (root) => Locator.all(root, locator).slice(0, 1));
const button = (name: string) => first(HtmlLocator.role('button', { name }));
const field = (name: string) => first(HtmlLocator.label(name));

const wait = (ms: number) =>
  Effect.gen(function* () {
    yield* TestClock.adjust(`${ms} millis`);
    yield* TestHost.settle;
  });

test('web login sends a code, counts the resend wait down and signs in with the right code', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(button('Continue'));
      expect(play.root.text()).toContain('Enter your work email.');
      yield* play.fire(field('Work email'), 'input', { value: 'ada@' });
      yield* play.click(button('Continue'));
      expect(play.root.text()).toContain('Add the @ and the domain');

      yield* play.fire(field('Work email'), 'input', { value: 'ada@fernhill.org' });
      yield* play.click(button('Continue'));
      expect(play.root.get(button('Continue')).attrs?.['aria-busy']).toBe('true');
      yield* wait(600);
      expect(play.root.text()).toContain('Check your email');
      expect(play.root.text()).toContain('ada@fernhill.org');
      expect(play.root.text()).toContain('Resend in 30 s');
      yield* wait(1000);
      expect(play.root.text()).toContain('Resend in 29 s');

      yield* play.mounted(OtpInput, { _tag: 'Changed', value: '111111' });
      yield* play.mounted(OtpInput, { _tag: 'Completed', value: '111111' });
      yield* wait(600);
      expect(play.root.text()).toContain('That code does not match.');

      yield* play.mounted(OtpInput, { _tag: 'Changed', value: '204816' });
      yield* play.mounted(OtpInput, { _tag: 'Completed', value: '204816' });
      yield* wait(600);
      expect(play.root.text()).toContain('You are signed in');
    }),
  ));

test('web login refuses a wrong password from the server and checks the sign-up form', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Welcome back');
      expect(play.root.text()).toContain('Our front desk stopped juggling three diaries.');

      yield* play.click(button('Sign in'));
      expect(play.root.text()).toContain('Enter your password.');

      yield* play.fire(field('Email'), 'input', { value: 'ada@fernhill.org' });
      yield* play.fire(field('Password'), 'input', { value: 'wrongpass' });
      yield* play.click(button('Sign in'));
      yield* wait(600);
      // The server's refusal is an alert with its icon and text.
      const refusal = play.root
        .all(HtmlLocator.role('alert'))
        .find((node) =>
          Locator.textOf(node).includes(
            'That email and password do not match. Check them and try again.',
          ),
        );
      expect(
        refusal !== undefined && Locator.elements(refusal).some((node) => node.tag === 'svg'),
      ).toBe(true);

      yield* play.click(button('Forgot password?'));
      yield* wait(600);
      expect(play.root.text()).toContain('We sent a reset link to ada@fernhill.org.');

      yield* play.click(button('Create account'));
      expect(play.root.text()).toContain('Enter your name.');
      expect(play.root.text()).toContain('Accept the terms to create an account.');
    }),
  ));

/** The last match: sign-up is the last layout on the page. */
const last = (locator: Locator.Locator) =>
  Locator.make('last', (root) => Locator.all(root, locator).slice(-1));

test('web sign-up shows pending until the server makes the account', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.fire(last(HtmlLocator.label('Your name')), 'input', { value: 'Ada Lovelace' });
      yield* play.fire(last(HtmlLocator.label('Work email')), 'input', {
        value: 'ada@fernhill.org',
      });
      yield* play.fire(last(HtmlLocator.label('Password')), 'input', { value: 'long enough' });
      yield* play.click(last(HtmlLocator.role('checkbox')));
      yield* play.click(button('Create account'));
      expect(play.root.get(button('Create account')).attrs?.['aria-busy']).toBe('true');
      yield* wait(600);
      expect(play.root.text()).toContain('Your account is ready');
    }),
  ));

const Heard = UiSchema.TaggedEnum({ Heard: { what: Schema.String } });

/** A caller of BlockLogin that writes each intent it hears, so a test can read them. */
const caller = (name: string, options: BlockLoginOptions<typeof Heard.Type>) =>
  Html.component({
    name,
    model: Schema.Struct({ heard: Schema.Array(Schema.String) }),
    message: Heard,
  }).make({
    init: () => ({ heard: [] }),
    update: { Heard: ($, { what }) => $.evolve({ heard: [...$.model.heard, what] }) },
    view: (h, model) =>
      h.div.children(
        blockLogin(h, {
          key: 'login',
          ...options,
          onSubmitEmail: (email) => Heard.Heard({ what: `email ${email}` }),
          onSignUp: (form) => Heard.Heard({ what: `signup ${form.email}` }),
          onPasskey: () => Heard.Heard({ what: 'passkey' }),
          onWorkAccount: () => Heard.Heard({ what: 'work account' }),
          onSso: (email) => Heard.Heard({ what: `sso ${email}` }),
          onVerifyCode: ({ email, code }) => Heard.Heard({ what: `code ${email} ${code}` }),
          onSubmitPassword: (form) => Heard.Heard({ what: `password ${form.email}` }),
        }),
        h.p.children(`Heard: ${model.heard.join(', ') || 'nothing'}`),
      ),
  });

test('web sign-up checks the name before it sends the form', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(caller('BlockLoginSignupTest', { layout: 'signup' }), {});
      yield* play.click(button('Create account'));
      expect(play.root.text()).toContain('Enter your name.');
      expect(play.root.text()).toContain('Heard: nothing');
    }),
  ));

test('web login emits an email it checked, and a pending one sends nothing twice', () =>
  run(
    Effect.gen(function* () {
      const idle = yield* HtmlPlay.make(caller('BlockLoginEmailIdle', { layout: 'code' }), {});
      yield* idle.fire(field('Work email'), 'input', { value: 'ada@fernhill.org' });
      yield* idle.click(button('Continue'));
      expect(idle.root.text()).toContain('Heard: email ada@fernhill.org');

      const busy = yield* HtmlPlay.make(
        caller('BlockLoginEmailPending', { layout: 'code', pending: 'email' }),
        {},
      );
      yield* busy.fire(field('Work email'), 'input', { value: 'ada@fernhill.org' });
      expect(busy.root.get(button('Continue')).attrs?.['aria-busy']).toBe('true');
      yield* Effect.exit(busy.click(button('Continue')));
      expect(busy.root.text()).toContain('Heard: nothing');
    }),
  ));

test('web login emits each sign-in intent, and a pending one leaves the others live', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(
        caller('BlockLoginMethods', { layout: 'code', pending: 'email' }),
        {},
      );
      yield* play.click(button('Sign in with a passkey'));
      yield* play.click(button('Continue with work account'));
      yield* play.fire(field('Work email'), 'input', { value: 'ada@fernhill.org' });
      yield* play.click(button('Continue with single sign-on'));
      expect(play.root.text()).toContain('Heard: passkey, work account, sso ada@fernhill.org');

      const code = yield* HtmlPlay.make(
        caller('BlockLoginCode', { layout: 'code', codeSentTo: 'ada@fernhill.org' }),
        {},
      );
      yield* code.mounted(OtpInput, { _tag: 'Changed', value: '123456' });
      yield* code.mounted(OtpInput, { _tag: 'Completed', value: '123456' });
      expect(code.root.text()).toContain('Heard: code ada@fernhill.org 123456');

      const password = yield* HtmlPlay.make(
        caller('BlockLoginPassword', { layout: 'centred' }),
        {},
      );
      yield* password.fire(field('Email'), 'input', { value: 'ada@fernhill.org' });
      yield* password.fire(field('Password'), 'input', { value: 'correct horse' });
      yield* password.click(button('Sign in'));
      expect(password.root.text()).toContain('Heard: password ada@fernhill.org');
    }),
  ));

test('web login shows its last step once signed in', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(
        caller('BlockLoginDone', { layout: 'code', done: true }),
        {},
      );
      expect(play.root.text()).toContain('You are signed in');
      expect(play.root.text()).toContain('Taking you to your workspace.');
    }),
  ));

test('web sign-in asks for a password and leaves its length to the server', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(button('Sign in'));
      expect(play.root.text()).toContain('Enter your password.');

      const short = yield* HtmlPlay.make(
        caller('BlockLoginShortPassword', { layout: 'centred' }),
        {},
      );
      yield* short.fire(field('Email'), 'input', { value: 'ada@fernhill.org' });
      yield* short.fire(field('Password'), 'input', { value: 'short' });
      yield* short.click(button('Sign in'));
      expect(short.root.text()).not.toContain('Use at least 8 characters.');
      expect(short.root.text()).toContain('Heard: password ada@fernhill.org');

      const signup = yield* HtmlPlay.make(
        caller('BlockLoginShortSignup', { layout: 'signup' }),
        {},
      );
      yield* signup.fire(field('Password'), 'input', { value: 'short' });
      yield* signup.click(button('Create account'));
      expect(signup.root.text()).toContain('Use at least 8 characters.');
    }),
  ));
