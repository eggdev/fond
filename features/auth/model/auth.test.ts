import { expect, test } from 'bun:test';

import * as Auth from '@features/auth/model/auth';
import { AppRoute } from '@repo/application/ui/routes';
import type { AuthUser } from '@repo/identity/types/auth';
import * as UiAuth from '@repo/identity/ui/auth';
import { Effect, Layer, Option } from 'effect';
import { Component, Router } from 'effect/ui';
import { TestHost } from 'effect/ui/testing';

const AuthComponent = Component.define(Auth.authScreenDefinition)
  .make({
    ...Auth.authScreenLogic,
    view: (h, model) =>
      h.el('div').children(
        Option.getOrElse(
          Option.orElse(model.maybeSignedInEmail, () => model.maybeError),
          () => h.props.mode,
        ),
      ),
  })
  .pipe(Component.provide(Auth.AuthCommandsLayer));

function makeFakeAuthClient() {
  let current: AuthUser | null = null;
  const users = new Map<string, { password: string; user: AuthUser }>();
  return Layer.succeed(UiAuth.AuthClient)({
    getSession: () => Effect.sync(() => (current ? Option.some(current) : Option.none())),
    signUp: ({ name, email, password }) =>
      Effect.sync(() => {
        if (users.has(email)) {
          return { ok: false, message: 'User already exists.' };
        }
        const user: AuthUser = { id: `u-${email}`, name, email, organizationId: `org-${email}` };
        users.set(email, { password, user });
        current = user;
        return { ok: true, user };
      }),
    signIn: ({ email, password }) =>
      Effect.sync(() => {
        const entry = users.get(email);
        if (!entry || entry.password !== password) {
          return { ok: false, message: 'Invalid email or password.' };
        }
        current = entry.user;
        return { ok: true, user: entry.user };
      }),
    signOut: () =>
      Effect.sync(() => {
        current = null;
      }),
  });
}

test('sign-up validates short passwords, registers a user, signs out, and sign-in rejects wrong passwords', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const signUp = yield* TestHost.mount(AuthComponent, { mode: 'sign-up' });
        yield* TestHost.settle;

        signUp.send(Auth.AuthMessage.TypedName({ value: 'Ada' }));
        signUp.send(Auth.AuthMessage.TypedEmail({ value: 'ada@example.test' }));
        signUp.send(Auth.AuthMessage.TypedPassword({ value: 'short' }));
        signUp.send(Auth.AuthMessage.Submitted());
        yield* TestHost.settle;
        expect(signUp.model()?.maybeError).toEqual(
          Option.some('Use at least 8 characters for your password.'),
        );

        signUp.send(Auth.AuthMessage.TypedPassword({ value: 'long-enough-password' }));
        signUp.send(Auth.AuthMessage.Submitted());
        yield* TestHost.settle;
        expect(signUp.model()?.maybeSignedInEmail).toEqual(Option.some('ada@example.test'));

        signUp.send(Auth.AuthMessage.ClickedSignOut());
        yield* TestHost.settle;
        expect(signUp.model()?.maybeSignedInEmail).toEqual(Option.none());

        const signIn = yield* TestHost.mount(AuthComponent, { mode: 'sign-in' });
        yield* TestHost.settle;
        signIn.send(Auth.AuthMessage.TypedEmail({ value: 'ada@example.test' }));
        signIn.send(Auth.AuthMessage.TypedPassword({ value: 'wrong-password' }));
        signIn.send(Auth.AuthMessage.Submitted());
        yield* TestHost.settle;
        expect(signIn.model()?.maybeError).toEqual(Option.some('Invalid email or password.'));

        signIn.send(Auth.AuthMessage.TypedPassword({ value: 'long-enough-password' }));
        signIn.send(Auth.AuthMessage.Submitted());
        yield* TestHost.settle;
        expect(signIn.model()?.maybeSignedInEmail).toEqual(Option.some('ada@example.test'));
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(
          TestHost.layer(),
          makeFakeAuthClient(),
          Router.memory({ routes: AppRoute, url: '/sign-up' }),
        ),
      ),
    ),
  );
});
