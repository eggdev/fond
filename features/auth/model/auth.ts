import * as NavigateToday from '@features/auth/model/navigate-today';
import type { Update } from '@repo/application/ui/update';
import * as Auth from '@repo/identity/ui/auth';
import { Effect, Layer, Match, Option, Schema } from 'effect';
import { Command, Component, UiSchema } from 'effect/ui';

export const AuthMode = Schema.Literals(['sign-in', 'sign-up']);
export type AuthMode = typeof AuthMode.Type;

export const AuthBusyAction = Schema.Literals(['credentials', 'apple', 'sign-out']);
export type AuthBusyAction = typeof AuthBusyAction.Type;

export const AuthMessage = UiSchema.TaggedEnum({
  TypedName: { value: Schema.String },
  TypedEmail: { value: Schema.String },
  TypedPassword: { value: Schema.String },
  ToggledPasswordVisibility: {},
  ToggledMode: {},
  Submitted: {},
  ClickedAppleSignIn: {},
  ClickedSignOut: {},
  ClickedContinue: {},
  LoadedSession: {
    maybeEmail: Schema.Option(Schema.String),
    appleAvailable: Schema.Boolean,
  },
  AuthSucceeded: { email: Schema.String },
  AuthFailed: { message: Schema.String },
  AppleCancelled: {},
  SignedOut: {},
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
  Schema.Struct({ kind: Schema.Literal('sign-in-apple') }),
  Schema.Struct({ kind: Schema.Literal('sign-out') }),
]);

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
                Effect.all([client.getSession(), client.isAppleAvailable()], {
                  concurrency: 'unbounded',
                }).pipe(
                  Effect.map(([maybeSession, appleAvailable]) =>
                    AuthMessage.LoadedSession({
                      maybeEmail: Option.map(maybeSession, (session) => session.email),
                      appleAvailable,
                    }),
                  ),
                ),
              'sign-up': ({ name, email, password }) =>
                Effect.map(client.signUp({ name, email, password }), (result) =>
                  result.ok
                    ? AuthMessage.AuthSucceeded({ email: result.user.email })
                    : AuthMessage.AuthFailed({ message: result.message }),
                ),
              'sign-in': ({ email, password }) =>
                Effect.map(client.signIn({ email, password }), (result) =>
                  result.ok
                    ? AuthMessage.AuthSucceeded({ email: result.user.email })
                    : AuthMessage.AuthFailed({ message: result.message }),
                ),
              'sign-in-apple': () =>
                Effect.map(client.signInWithApple(), (result) => {
                  if (result.ok) {
                    return AuthMessage.AuthSucceeded({ email: result.user.email });
                  }
                  if (result.cancelled) {
                    return AuthMessage.AppleCancelled();
                  }
                  return AuthMessage.AuthFailed({ message: result.message });
                }),
              'sign-out': () => Effect.as(client.signOut(), AuthMessage.SignedOut()),
            }),
          ),
    ),
  );
}

export const AuthCommandsLayer = Layer.mergeAll(
  RunAuthAction.layer,
  NavigateToday.NavigateToday.layer,
);

export const authScreenDefinition = {
  name: 'AuthScreen',
  props: Schema.Struct({ mode: AuthMode }),
  model: Schema.Struct({
    mode: AuthMode,
    name: Schema.String,
    email: Schema.String,
    password: Schema.String,
    showPassword: Schema.Boolean,
    loadingSession: Schema.Boolean,
    busy: Schema.Boolean,
    busyAction: Schema.NullOr(AuthBusyAction),
    appleAvailable: Schema.Boolean,
    maybeError: Schema.Option(Schema.String),
    maybeSignedInEmail: Schema.Option(Schema.String),
  }),
  message: AuthMessage,
};

const AuthDef = Component.define(authScreenDefinition);

export const authScreenLogic = {
  init: AuthDef.init(($) =>
    $.set({
      mode: $.props.mode,
      name: '',
      email: '',
      password: '',
      showPassword: false,
      loadingSession: true,
      busy: false,
      busyAction: null,
      appleAvailable: false,
      maybeError: Option.none(),
      maybeSignedInEmail: Option.none(),
    }).run(RunAuthAction.make({ action: { kind: 'load-session' } })),
  ),

  update: {
    TypedName: ($: Update<typeof AuthDef>, { value }: typeof AuthMessage.cases.TypedName.Type) =>
      $.evolve({ name: value, maybeError: Option.none() }),

    TypedEmail: ($: Update<typeof AuthDef>, { value }: typeof AuthMessage.cases.TypedEmail.Type) =>
      $.evolve({ email: value, maybeError: Option.none() }),

    TypedPassword: (
      $: Update<typeof AuthDef>,
      { value }: typeof AuthMessage.cases.TypedPassword.Type,
    ) => $.evolve({ password: value, maybeError: Option.none() }),

    ToggledPasswordVisibility: ($: Update<typeof AuthDef>) =>
      $.evolve({ showPassword: !$.model.showPassword }),

    ToggledMode: ($: Update<typeof AuthDef>) =>
      $.evolve({
        mode: $.model.mode === 'sign-up' ? 'sign-in' : 'sign-up',
        maybeError: Option.none(),
      }),

    Submitted: ($: Update<typeof AuthDef>) => {
      if ($.model.busy) {
        return $.model;
      }

      const email = $.model.email.trim();
      const { password } = $.model;

      if ($.model.mode === 'sign-up') {
        const name = $.model.name.trim();

        if (!name) {
          return $.evolve({ maybeError: Option.some('Enter your name.') });
        }

        if (!email) {
          return $.evolve({ maybeError: Option.some('Enter your email.') });
        }

        if (password.length < 8) {
          return $.evolve({
            maybeError: Option.some('Use at least 8 characters for your password.'),
          });
        }

        return $.evolve({
          busy: true,
          busyAction: 'credentials',
          maybeError: Option.none(),
        }).run(RunAuthAction.make({ action: { kind: 'sign-up', name, email, password } }));
      }

      if (!email || !password) {
        return $.evolve({ maybeError: Option.some('Enter your email and password.') });
      }

      return $.evolve({
        busy: true,
        busyAction: 'credentials',
        maybeError: Option.none(),
      }).run(RunAuthAction.make({ action: { kind: 'sign-in', email, password } }));
    },

    ClickedAppleSignIn: ($: Update<typeof AuthDef>) => {
      if ($.model.busy) {
        return $.model;
      }
      return $.evolve({ busy: true, busyAction: 'apple', maybeError: Option.none() }).run(
        RunAuthAction.make({ action: { kind: 'sign-in-apple' } }),
      );
    },

    ClickedSignOut: ($: Update<typeof AuthDef>) => {
      if ($.model.busy) {
        return $.model;
      }
      return $.evolve({ busy: true, busyAction: 'sign-out', maybeError: Option.none() }).run(
        RunAuthAction.make({ action: { kind: 'sign-out' } }),
      );
    },

    ClickedContinue: ($: Update<typeof AuthDef>) => $.run(NavigateToday.NavigateToday.make({})),

    LoadedSession: (
      $: Update<typeof AuthDef>,
      { maybeEmail, appleAvailable }: typeof AuthMessage.cases.LoadedSession.Type,
    ) => $.evolve({ loadingSession: false, maybeSignedInEmail: maybeEmail, appleAvailable }),

    AuthSucceeded: (
      $: Update<typeof AuthDef>,
      { email }: typeof AuthMessage.cases.AuthSucceeded.Type,
    ) =>
      $.evolve({
        busy: false,
        busyAction: null,
        maybeError: Option.none(),
        password: '',
        showPassword: false,
        maybeSignedInEmail: Option.some(email),
      }),

    AuthFailed: (
      $: Update<typeof AuthDef>,
      { message }: typeof AuthMessage.cases.AuthFailed.Type,
    ) => $.evolve({ busy: false, busyAction: null, maybeError: Option.some(message) }),

    AppleCancelled: ($: Update<typeof AuthDef>) => $.evolve({ busy: false, busyAction: null }),

    SignedOut: ($: Update<typeof AuthDef>) =>
      $.evolve({
        busy: false,
        busyAction: null,
        maybeError: Option.none(),
        password: '',
        showPassword: false,
        maybeSignedInEmail: Option.none(),
      }),
  },
};
