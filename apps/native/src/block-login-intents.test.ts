import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import type { BlockLoginOptions } from '@repo/design-system/ui/block-login-options';
import { blockLogin } from '@repo/design-system/ui/native/block-login';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

const Heard = UiSchema.TaggedEnum({ Heard: { what: Schema.String } });

/** A caller of BlockLogin that writes each intent it hears, so a test can read them. */
const caller = (name: string, options: BlockLoginOptions<typeof Heard.Type>) => {
  const Inner = Native.component({
    name: `${name}Inner`,
    reads: Theme.nativeThemeReads,
    model: Schema.Struct({ heard: Schema.Array(Schema.String) }),
    message: Heard,
  }).make({
    init: () => ({ heard: [] }),
    update: { Heard: ($, { what }) => $.evolve({ heard: [...$.model.heard, what] }) },
    view: (h, model) =>
      h.view.children(
        blockLogin(h, {
          key: 'login',
          ...options,
          onSubmitEmail: (email) => Heard.Heard({ what: `email ${email}` }),
          onResendCode: (email) => Heard.Heard({ what: `resend ${email}` }),
          onPasskey: () => Heard.Heard({ what: 'passkey' }),
        }),
        h.text.children(`Heard: ${model.heard.join(', ') || 'nothing'}`),
      ),
  });
  return Native.component({ name, model: Schema.Null, message: Schema.Never }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
  });
};

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']) === label),
  );
const input = (placeholder: string) =>
  Locator.make(placeholder, (root) =>
    Locator.elements(root).filter((n) => n.props?.['placeholder'] === placeholder),
  );
const run = (body: Effect.Effect<void, unknown, never>) => Effect.runPromise(body);
const provide = Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')));

test('native login emits an email it checked, and a pending one sends nothing twice', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(caller('NativeLoginEmailIdle', { layout: 'code' }), {});
      yield* play.fire(input('name@example.com'), 'input', { value: 'ada@fernhill.org' });
      yield* play.fire(labelled('Continue'), 'press');
      expect(play.root.text()).toContain('Heard: email ada@fernhill.org');
    }).pipe(Effect.scoped, provide),
  );
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(
        caller('NativeLoginEmailPending', { layout: 'code', pending: 'email' }),
        {},
      );
      yield* play.fire(input('name@example.com'), 'input', { value: 'ada@fernhill.org' });
      const [send] = play.root.all(labelled('Continue'));
      expect(send?.props?.['accessibilityState']).toMatchObject({ disabled: true, busy: true });
      const pressed = yield* Effect.exit(play.fire(labelled('Continue'), 'press'));
      expect(pressed._tag).toBe('Failure');
      expect(play.root.text()).toContain('Heard: nothing');
    }).pipe(Effect.scoped, provide),
  );
});

test('native Resend code and Forgot password read as busy while their intent is pending', async () => {
  await run(
    Effect.gen(function* () {
      const idle = yield* Play.make(
        caller('NativeLoginResendIdle', { layout: 'code', codeSentTo: 'ada@fernhill.org' }),
        {},
      );
      yield* idle.fire(labelled('Resend code'), 'press');
      expect(idle.root.text()).toContain('Heard: resend ada@fernhill.org');
    }).pipe(Effect.scoped, provide),
  );
  for (const [options, label] of [
    [{ layout: 'code', codeSentTo: 'ada@fernhill.org', pending: 'resend' }, 'Resend code'],
    [{ layout: 'centred', pending: 'reset' }, 'Forgot password?'],
  ] as const) {
    await run(
      Effect.gen(function* () {
        const play = yield* Play.make(caller(`NativeLoginBusy${label.length}`, options), {});
        const [link] = play.root.all(labelled(label));
        expect(link?.props?.['accessibilityState']).toEqual({ disabled: true, busy: true });
        expect(link?.props?.['onPress']).toBeUndefined();
        // A link keeps its 44pt target while it waits.
        expect(link?.props?.['minHeight']).toBe(44);
      }).pipe(Effect.scoped, provide),
    );
  }
});

test('native login leaves the other intents live while one is pending, and shows its last step', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(
        caller('NativeLoginLiveSibling', { layout: 'code', pending: 'email' }),
        {},
      );
      yield* play.fire(labelled('Sign in with a passkey'), 'press');
      expect(play.root.text()).toContain('Heard: passkey');
    }).pipe(Effect.scoped, provide),
  );
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(caller('NativeLoginDone', { layout: 'code', done: true }), {});
      expect(play.root.text()).toContain('You are signed in');
    }).pipe(Effect.scoped, provide),
  );
});
