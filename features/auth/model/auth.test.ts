import { expect, test } from 'bun:test';

import * as Auth from '@features/auth/model/auth';
import { AppRoute } from '@repo/application/ui/routes';
import type { AuthResult, AuthUser } from '@repo/identity/types/auth';
import * as UiAuth from '@repo/identity/ui/auth';
import { Deferred, Effect, Layer, Option } from 'effect';
import { Component, Router } from 'effect/ui';
import { TestHost } from 'effect/ui/testing';

const AuthComponent = Component.define(Auth.authScreenDefinition)
  .make({
    ...Auth.authScreenLogic,
    view: (h, model) =>
      h.el('div').children(
        Option.getOrElse(
          Option.orElse(model.maybeSignedInEmail, () => model.maybeError),
          () => model.mode,
        ),
      ),
  })
  .pipe(Component.provide(Auth.AuthCommandsLayer));

function makeFakeAuthClient(options?: {
  readonly appleAvailable?: boolean;
  readonly signInWithApple?: () => AuthResult;
}) {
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
    isAppleAvailable: () => Effect.succeed(options?.appleAvailable ?? false),
    signInWithApple: () =>
      Effect.sync(() => {
        const outcome = options?.signInWithApple?.() ?? {
          ok: false as const,
          message: 'Sign in with Apple is not configured in this environment.',
        };
        if (outcome.ok) {
          current = outcome.user;
        }
        return outcome;
      }),
    signOut: () =>
      Effect.sync(() => {
        current = null;
      }),
    getHouseholdInfo: () =>
      Effect.sync(() =>
        current
          ? Option.some({
              organizationId: current.organizationId,
              inviteCode: 'FOND-TEST23',
              members: [{ id: current.id, name: current.name, email: current.email }],
            })
          : Option.none(),
      ),
    joinHousehold: () =>
      Effect.succeed({
        ok: false,
        message: 'Invite code not found. Check the code and try again.',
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

test('ToggledMode switches between sign-in and sign-up in place and clears errors', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const auth = yield* TestHost.mount(AuthComponent, { mode: 'sign-in' });
        yield* TestHost.settle;
        expect(auth.model()?.mode).toBe('sign-in');

        auth.send(Auth.AuthMessage.Submitted());
        yield* TestHost.settle;
        expect(auth.model()?.maybeError).toEqual(Option.some('Enter your email and password.'));

        auth.send(Auth.AuthMessage.ToggledMode());
        yield* TestHost.settle;
        expect(auth.model()?.mode).toBe('sign-up');
        expect(auth.model()?.maybeError).toEqual(Option.none());

        auth.send(Auth.AuthMessage.TypedName({ value: 'Grace' }));
        auth.send(Auth.AuthMessage.TypedEmail({ value: 'grace@example.test' }));
        auth.send(Auth.AuthMessage.TypedPassword({ value: 'long-enough-password' }));
        auth.send(Auth.AuthMessage.Submitted());
        yield* TestHost.settle;
        expect(auth.model()?.maybeSignedInEmail).toEqual(Option.some('grace@example.test'));

        auth.send(Auth.AuthMessage.ToggledMode());
        yield* TestHost.settle;
        expect(auth.model()?.mode).toBe('sign-in');
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(
          TestHost.layer(),
          makeFakeAuthClient(),
          Router.memory({ routes: AppRoute, url: '/sign-in' }),
        ),
      ),
    ),
  );
});

test('Apple sign-in succeeds and cancellation clears busy with no error', async () => {
  let shouldCancel = true;
  const fakeAuth = makeFakeAuthClient({
    appleAvailable: true,
    signInWithApple: () =>
      shouldCancel
        ? { ok: false, cancelled: true, message: '' }
        : {
            ok: true,
            user: {
              id: 'u-apple',
              name: 'Ada Apple',
              email: 'ada@privaterelay.appleid.com',
              organizationId: 'org-apple',
            },
          },
  });

  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const auth = yield* TestHost.mount(AuthComponent, { mode: 'sign-in' });
        yield* TestHost.settle;
        expect(auth.model()?.appleAvailable).toBe(true);

        auth.send(Auth.AuthMessage.ClickedAppleSignIn());
        yield* TestHost.settle;
        expect(auth.model()?.busy).toBe(false);
        expect(auth.model()?.maybeError).toEqual(Option.none());
        expect(auth.model()?.maybeSignedInEmail).toEqual(Option.none());

        shouldCancel = false;
        auth.send(Auth.AuthMessage.ClickedAppleSignIn());
        yield* TestHost.settle;
        expect(auth.model()?.busy).toBe(false);
        expect(auth.model()?.maybeError).toEqual(Option.none());
        expect(auth.model()?.maybeSignedInEmail).toEqual(
          Option.some('ada@privaterelay.appleid.com'),
        );
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(
          TestHost.layer(),
          fakeAuth,
          Router.memory({ routes: AppRoute, url: '/sign-in' }),
        ),
      ),
    ),
  );
});

test('AuthScreen tracks busyAction per method and guards ClickedSignOut against double-submit', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const signOutGate = yield* Deferred.make<boolean>();
        let signOutCalls = 0;
        const slowAuth = Layer.succeed(UiAuth.AuthClient)({
          getSession: () =>
            Effect.succeed(
              Option.some({
                id: 'u-1',
                name: 'Ada',
                email: 'ada@example.test',
                organizationId: 'org-1',
              }),
            ),
          signUp: () => Effect.succeed({ ok: false, message: 'unused' }),
          signIn: () => Effect.succeed({ ok: false, message: 'unused' }),
          isAppleAvailable: () => Effect.succeed(false),
          signInWithApple: () => Effect.succeed({ ok: false, message: 'unused' }),
          signOut: () =>
            Effect.sync(() => {
              signOutCalls += 1;
            }).pipe(Effect.andThen(Deferred.await(signOutGate)), Effect.asVoid),
          getHouseholdInfo: () => Effect.succeed(Option.none()),
          joinHousehold: () => Effect.succeed({ ok: false, message: 'unused' }),
        });

        const auth = yield* TestHost.mount(AuthComponent, { mode: 'sign-in' }).pipe(
          Effect.provide(slowAuth),
        );
        yield* TestHost.settle;
        expect(auth.model()?.busy).toBe(false);
        expect(auth.model()?.busyAction).toBeNull();

        auth.send(Auth.AuthMessage.ClickedSignOut());
        auth.send(Auth.AuthMessage.ClickedSignOut());
        yield* TestHost.settle;
        expect(auth.model()?.busy).toBe(true);
        expect(auth.model()?.busyAction).toBe('sign-out');
        expect(signOutCalls).toBe(1);

        yield* Deferred.succeed(signOutGate, true);
        yield* TestHost.settle;
        expect(auth.model()?.busy).toBe(false);
        expect(auth.model()?.busyAction).toBeNull();
        expect(auth.model()?.maybeSignedInEmail).toEqual(Option.none());
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(TestHost.layer(), Router.memory({ routes: AppRoute, url: '/sign-in' })),
      ),
    ),
  );
});
