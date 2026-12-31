import { expect, test } from 'bun:test';

import * as Auth from '@features/auth/model/auth';
import { AppRoute } from '@repo/application/ui/routes';
import type { AuthUser, SavedProfile } from '@repo/identity/types/auth';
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
  const saved = new Map<string, SavedProfile>();
  return Layer.succeed(UiAuth.AuthClient)({
    getSession: () => Effect.sync(() => (current ? Option.some(current) : Option.none())),
    signUp: ({ name, email, password }) =>
      Effect.sync(() => {
        if (users.has(email)) {
          return { ok: false, message: 'User already exists.' };
        }
        const user: AuthUser = { id: `u-${email}`, name, email, organizationId: `org-${email}` };
        users.set(email, { password, user });
        saved.set(user.id, { user, hasToken: true, addedAtMs: 1 });
        current = user;
        return { ok: true, user };
      }),
    signIn: ({ email, password }) =>
      Effect.sync(() => {
        const entry = users.get(email);
        if (!entry || entry.password !== password) {
          return { ok: false, message: 'Invalid email or password.' };
        }
        saved.set(entry.user.id, { user: entry.user, hasToken: true, addedAtMs: 1 });
        current = entry.user;
        return { ok: true, user: entry.user };
      }),
    signOut: () =>
      Effect.sync(() => {
        if (current) {
          saved.delete(current.id);
        }
        current = null;
      }),
    listProfiles: () => Effect.sync(() => [...saved.values()]),
    switchProfile: (userId) =>
      Effect.sync(() => {
        const found = saved.get(userId);
        if (!found) {
          return { ok: false, message: 'Profile not found.' };
        }
        current = found.user;
        return { ok: true, user: found.user };
      }),
    removeProfile: (userId) =>
      Effect.sync(() => {
        saved.delete(userId);
        if (current?.id === userId) {
          current = null;
        }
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

test('multi-profile flow adds a second profile, switches between profiles, and removes one cleanly', async () => {
  const clientLayer = makeFakeAuthClient();
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const client = yield* UiAuth.AuthClient;
        yield* client.signUp({
          name: 'Brendan',
          email: 'brendan@example.test',
          password: 'password-brendan-123',
        });
        yield* client.signUp({
          name: 'Partner',
          email: 'partner@example.test',
          password: 'password-partner-123',
        });
        // Start signed in as Brendan via sign-in screen.
        yield* client.signIn({
          email: 'brendan@example.test',
          password: 'password-brendan-123',
        });

        const screen = yield* TestHost.mount(AuthComponent, { mode: 'sign-in' });
        yield* TestHost.settle;
        expect(screen.model()?.maybeSignedInEmail).toEqual(Option.some('brendan@example.test'));
        expect(screen.model()?.profiles.map((p) => p.user.email)).toEqual([
          'brendan@example.test',
          'partner@example.test',
        ]);

        // Add/authenticate Partner profile from the add-profile flow.
        screen.send(Auth.AuthMessage.ClickedAddProfile());
        yield* TestHost.settle;
        expect(screen.model()?.addingProfile).toBe(true);
        screen.send(Auth.AuthMessage.TypedEmail({ value: 'partner@example.test' }));
        screen.send(Auth.AuthMessage.TypedPassword({ value: 'password-partner-123' }));
        screen.send(Auth.AuthMessage.Submitted());
        yield* TestHost.settle;
        expect(screen.model()?.addingProfile).toBe(false);
        expect(screen.model()?.maybeSignedInEmail).toEqual(Option.some('partner@example.test'));

        // Switch back to Brendan in one tap.
        screen.send(Auth.AuthMessage.ClickedSwitchProfile({ userId: 'u-brendan@example.test' }));
        yield* TestHost.settle;
        expect(screen.model()?.maybeSignedInEmail).toEqual(Option.some('brendan@example.test'));

        // Remove Partner while Brendan remains active.
        screen.send(Auth.AuthMessage.ClickedRemoveProfile({ userId: 'u-partner@example.test' }));
        yield* TestHost.settle;
        expect(screen.model()?.maybeSignedInEmail).toEqual(Option.some('brendan@example.test'));
        expect(screen.model()?.profiles.map((p) => p.user.email)).toEqual(['brendan@example.test']);
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(
          TestHost.layer(),
          clientLayer,
          Router.memory({ routes: AppRoute, url: '/sign-in' }),
        ),
      ),
    ),
  );
});
