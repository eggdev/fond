import type { Update } from '@repo/application/ui/update';
import * as IdentityTypes from '@repo/identity/types/auth';
import * as Auth from '@repo/identity/ui/auth';
import { Effect, Match, Option, Schema } from 'effect';
import { Command, Component, UiSchema } from 'effect/ui';

export const AuthMode = Schema.Literals(['sign-in', 'sign-up']);
export type AuthMode = typeof AuthMode.Type;

const AuthEvent = UiSchema.TaggedEnum({
  Authenticated: { user: IdentityTypes.AuthUser },
  SignedOut: {},
});

export const AuthMessage = UiSchema.TaggedEnum({
  TypedName: { value: Schema.String },
  TypedEmail: { value: Schema.String },
  TypedPassword: { value: Schema.String },
  Submitted: {},
  ClickedSignOut: {},
  ClickedAddProfile: {},
  ClickedCancelAddProfile: {},
  ClickedSwitchProfile: { userId: Schema.String },
  ClickedRemoveProfile: { userId: Schema.String },
  LoadedSession: {
    maybeUser: Schema.Option(IdentityTypes.AuthUser),
    profiles: Schema.Array(IdentityTypes.SavedProfile),
  },
  AuthSucceeded: {
    user: IdentityTypes.AuthUser,
    profiles: Schema.Array(IdentityTypes.SavedProfile),
  },
  AuthFailed: {
    message: Schema.String,
    profiles: Schema.optional(Schema.Array(IdentityTypes.SavedProfile)),
  },
  SignedOut: { profiles: Schema.Array(IdentityTypes.SavedProfile) },
  ProfileRemoved: {
    profiles: Schema.Array(IdentityTypes.SavedProfile),
    removedActive: Schema.Boolean,
  },
});

const AuthAction = Schema.Union([
  Schema.Struct({ kind: Schema.Literal('load-session') }),
  Schema.Struct({
    kind: Schema.Literal('sign-up'),
    name: Schema.String,
    email: Schema.String,
    password: Schema.String,
  }),
  Schema.Struct({
    kind: Schema.Literal('sign-in'),
    email: Schema.String,
    password: Schema.String,
  }),
  Schema.Struct({ kind: Schema.Literal('sign-out') }),
  Schema.Struct({ kind: Schema.Literal('switch-profile'), userId: Schema.String }),
  Schema.Struct({
    kind: Schema.Literal('remove-profile'),
    userId: Schema.String,
    isActive: Schema.Boolean,
  }),
]);

function readProfiles(client: Auth.AuthClient['Service']) {
  return client.listProfiles ? client.listProfiles() : Effect.succeed([]);
}

class RunAuthAction extends Command.Service<RunAuthAction>()('auth/RunAuthAction', {
  args: { action: AuthAction },
  success: AuthMessage,
  mode: 'queue',
}) {
  static readonly layer = this.toLayer(
    Effect.map(
      Auth.AuthClient,
      (client) =>
        ({ action }) =>
          Match.value(action).pipe(
            Match.discriminatorsExhaustive('kind')({
              'load-session': () =>
                Effect.gen(function* () {
                  const maybeUser = yield* client.getSession();
                  const profiles = yield* readProfiles(client);
                  return AuthMessage.LoadedSession({ maybeUser, profiles: [...profiles] });
                }),
              'sign-up': ({ name, email, password }) =>
                Effect.gen(function* () {
                  const result = yield* client.signUp({ name, email, password });
                  const profiles = yield* readProfiles(client);
                  return result.ok
                    ? AuthMessage.AuthSucceeded({ user: result.user, profiles: [...profiles] })
                    : AuthMessage.AuthFailed({ message: result.message, profiles: [...profiles] });
                }),
              'sign-in': ({ email, password }) =>
                Effect.gen(function* () {
                  const result = yield* client.signIn({ email, password });
                  const profiles = yield* readProfiles(client);
                  return result.ok
                    ? AuthMessage.AuthSucceeded({ user: result.user, profiles: [...profiles] })
                    : AuthMessage.AuthFailed({ message: result.message, profiles: [...profiles] });
                }),
              'sign-out': () =>
                Effect.gen(function* () {
                  yield* client.signOut();
                  const profiles = yield* readProfiles(client);
                  return AuthMessage.SignedOut({ profiles: [...profiles] });
                }),
              'switch-profile': ({ userId }) =>
                Effect.gen(function* () {
                  if (!client.switchProfile) {
                    return AuthMessage.AuthFailed({
                      message: 'Profile switching is not available in this environment.',
                    });
                  }
                  const result = yield* client.switchProfile(userId);
                  const profiles = yield* readProfiles(client);
                  return result.ok
                    ? AuthMessage.AuthSucceeded({ user: result.user, profiles: [...profiles] })
                    : AuthMessage.AuthFailed({ message: result.message, profiles: [...profiles] });
                }),
              'remove-profile': ({ userId, isActive }) =>
                Effect.gen(function* () {
                  if (client.removeProfile) {
                    yield* client.removeProfile(userId);
                  } else if (isActive) {
                    yield* client.signOut();
                  }
                  const profiles = yield* readProfiles(client);
                  return AuthMessage.ProfileRemoved({
                    profiles: [...profiles],
                    removedActive: isActive,
                  });
                }),
            }),
          ),
    ),
  );
}

export const AuthCommandsLayer = RunAuthAction.layer;

const AuthField = Schema.Literals(['name', 'email', 'password']);

export const authScreenDefinition = {
  name: 'AuthScreen',
  events: AuthEvent,
  props: Schema.Struct({ mode: AuthMode, todayHref: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    name: Schema.String,
    email: Schema.String,
    password: Schema.String,
    loadingSession: Schema.Boolean,
    busy: Schema.Boolean,
    addingProfile: Schema.Boolean,
    switchingUserId: Schema.NullOr(Schema.String),
    maybeError: Schema.Option(Schema.String),
    invalidField: Schema.NullOr(AuthField),
    maybeSignedInEmail: Schema.Option(Schema.String),
    activeUser: Schema.Option(IdentityTypes.AuthUser),
    profiles: Schema.Array(IdentityTypes.SavedProfile),
  }),
  message: AuthMessage,
};

const AuthDef = Component.define(authScreenDefinition);

export const authScreenLogic = {
  init: AuthDef.init(($) =>
    $.set({
      name: '',
      email: '',
      password: '',
      loadingSession: true,
      busy: false,
      addingProfile: false,
      switchingUserId: null,
      maybeError: Option.none(),
      invalidField: null,
      maybeSignedInEmail: Option.none(),
      activeUser: Option.none(),
      profiles: [],
    }).run(RunAuthAction.make({ action: { kind: 'load-session' } })),
  ),

  update: {
    TypedName: ($: Update<typeof AuthDef>, { value }: typeof AuthMessage.cases.TypedName.Type) =>
      $.evolve({ name: value, maybeError: Option.none(), invalidField: null }),

    TypedEmail: ($: Update<typeof AuthDef>, { value }: typeof AuthMessage.cases.TypedEmail.Type) =>
      $.evolve({ email: value, maybeError: Option.none(), invalidField: null }),

    TypedPassword: (
      $: Update<typeof AuthDef>,
      { value }: typeof AuthMessage.cases.TypedPassword.Type,
    ) => $.evolve({ password: value, maybeError: Option.none(), invalidField: null }),

    Submitted: ($: Update<typeof AuthDef>) => {
      if ($.model.busy) {
        return $;
      }

      const email = $.model.email.trim();
      const { password } = $.model;
      const isSignUp = $.props.mode === 'sign-up' && !$.model.addingProfile;

      if (isSignUp) {
        const name = $.model.name.trim();

        if (!name) {
          return $.evolve({ maybeError: Option.some('Enter your name.'), invalidField: 'name' });
        }

        if (!email) {
          return $.evolve({ maybeError: Option.some('Enter your email.'), invalidField: 'email' });
        }

        if (password.length < 8) {
          return $.evolve({
            maybeError: Option.some('Use at least 8 characters for your password.'),
            invalidField: 'password',
          });
        }

        return $.evolve({ busy: true, maybeError: Option.none() }).run(
          RunAuthAction.make({ action: { kind: 'sign-up', name, email, password } }),
        );
      }

      if (!email || !password) {
        return $.evolve({
          maybeError: Option.some('Enter your email and password.'),
          invalidField: email ? 'password' : 'email',
        });
      }

      return $.evolve({ busy: true, maybeError: Option.none() }).run(
        RunAuthAction.make({ action: { kind: 'sign-in', email, password } }),
      );
    },

    ClickedSignOut: ($: Update<typeof AuthDef>) =>
      $.evolve({ busy: true, maybeError: Option.none(), addingProfile: false }).run(
        RunAuthAction.make({ action: { kind: 'sign-out' } }),
      ),

    ClickedAddProfile: ($: Update<typeof AuthDef>) =>
      $.evolve({
        addingProfile: true,
        name: '',
        email: '',
        password: '',
        maybeError: Option.none(),
        invalidField: null,
      }),

    ClickedCancelAddProfile: ($: Update<typeof AuthDef>) =>
      $.evolve({
        addingProfile: false,
        password: '',
        maybeError: Option.none(),
        invalidField: null,
      }),

    ClickedSwitchProfile: (
      $: Update<typeof AuthDef>,
      { userId }: typeof AuthMessage.cases.ClickedSwitchProfile.Type,
    ) => {
      if ($.model.busy) {
        return $;
      }
      return $.evolve({ busy: true, switchingUserId: userId, maybeError: Option.none() }).run(
        RunAuthAction.make({ action: { kind: 'switch-profile', userId } }),
      );
    },

    ClickedRemoveProfile: (
      $: Update<typeof AuthDef>,
      { userId }: typeof AuthMessage.cases.ClickedRemoveProfile.Type,
    ) => {
      if ($.model.busy) {
        return $;
      }
      const isActive = Option.isSome($.model.activeUser) && $.model.activeUser.value.id === userId;
      return $.evolve({ busy: true, maybeError: Option.none() }).run(
        RunAuthAction.make({ action: { kind: 'remove-profile', userId, isActive } }),
      );
    },

    LoadedSession: (
      $: Update<typeof AuthDef>,
      { maybeUser, profiles }: typeof AuthMessage.cases.LoadedSession.Type,
    ) =>
      $.evolve({
        loadingSession: false,
        activeUser: maybeUser,
        maybeSignedInEmail: Option.map(maybeUser, (user) => user.email),
        profiles: [...profiles],
      }),

    AuthSucceeded: (
      $: Update<typeof AuthDef>,
      { user, profiles }: typeof AuthMessage.cases.AuthSucceeded.Type,
    ) =>
      $.evolve({
        busy: false,
        addingProfile: false,
        switchingUserId: null,
        maybeError: Option.none(),
        password: '',
        activeUser: Option.some(user),
        maybeSignedInEmail: Option.some(user.email),
        profiles: [...profiles],
      }).emit(AuthEvent.Authenticated({ user })),

    AuthFailed: (
      $: Update<typeof AuthDef>,
      { message, profiles }: typeof AuthMessage.cases.AuthFailed.Type,
    ) =>
      $.evolve({
        busy: false,
        switchingUserId: null,
        maybeError: Option.some(message),
        ...(profiles === undefined ? {} : { profiles: [...profiles] }),
      }),

    SignedOut: ($: Update<typeof AuthDef>, { profiles }: typeof AuthMessage.cases.SignedOut.Type) =>
      $.evolve({
        busy: false,
        addingProfile: false,
        switchingUserId: null,
        maybeError: Option.none(),
        password: '',
        activeUser: Option.none(),
        maybeSignedInEmail: Option.none(),
        profiles: [...profiles],
      }).emit(AuthEvent.SignedOut()),

    ProfileRemoved: (
      $: Update<typeof AuthDef>,
      { profiles, removedActive }: typeof AuthMessage.cases.ProfileRemoved.Type,
    ) => {
      const next = $.evolve({
        busy: false,
        switchingUserId: null,
        maybeError: Option.none(),
        profiles: [...profiles],
        ...(removedActive
          ? { activeUser: Option.none(), maybeSignedInEmail: Option.none(), addingProfile: false }
          : {}),
      });
      return removedActive ? next.emit(AuthEvent.SignedOut()) : next;
    },
  },
};

export function withValidationFocus(
  focus: (field: typeof AuthField.Type) => Command.Command<Component.Noop>,
) {
  return {
    ...authScreenLogic,
    update: {
      ...authScreenLogic.update,
      Submitted: ($: Update<typeof AuthDef>) => {
        const next = authScreenLogic.update.Submitted($);
        const { invalidField } = next.model;
        return invalidField === null ? next : next.run(focus(invalidField));
      },
    },
  };
}
