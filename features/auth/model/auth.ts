import type { Update } from '@repo/application/ui/update';
import * as Auth from '@repo/identity/ui/auth';
import { Effect, Match, Option, Schema } from 'effect';
import { Command, Component, UiSchema } from 'effect/ui';

export const AuthMode = Schema.Literals(['sign-in', 'sign-up']);
export type AuthMode = typeof AuthMode.Type;

export const AuthMessage = UiSchema.TaggedEnum({
  TypedName: { value: Schema.String },
  TypedEmail: { value: Schema.String },
  TypedPassword: { value: Schema.String },
  Submitted: {},
  ClickedSignOut: {},
  LoadedSession: { maybeEmail: Schema.Option(Schema.String) },
  AuthSucceeded: { email: Schema.String },
  AuthFailed: { message: Schema.String },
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
                Effect.map(client.getSession(), (maybeSession) =>
                  AuthMessage.LoadedSession({
                    maybeEmail: Option.map(maybeSession, (session) => session.email),
                  }),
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
              'sign-out': () => Effect.as(client.signOut(), AuthMessage.SignedOut()),
            }),
          ),
    ),
  );
}

export const AuthCommandsLayer = RunAuthAction.layer;

const AuthField = Schema.Literals(['name', 'email', 'password']);

export const authScreenDefinition = {
  name: 'AuthScreen',
  props: Schema.Struct({ mode: AuthMode }),
  model: Schema.Struct({
    name: Schema.String,
    email: Schema.String,
    password: Schema.String,
    loadingSession: Schema.Boolean,
    busy: Schema.Boolean,
    maybeError: Schema.Option(Schema.String),
    invalidField: Schema.NullOr(AuthField),
    maybeSignedInEmail: Schema.Option(Schema.String),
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
      maybeError: Option.none(),
      invalidField: null,
      maybeSignedInEmail: Option.none(),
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

      if ($.props.mode === 'sign-up') {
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
      $.evolve({ busy: true, maybeError: Option.none() }).run(
        RunAuthAction.make({ action: { kind: 'sign-out' } }),
      ),

    LoadedSession: (
      $: Update<typeof AuthDef>,
      { maybeEmail }: typeof AuthMessage.cases.LoadedSession.Type,
    ) => $.evolve({ loadingSession: false, maybeSignedInEmail: maybeEmail }),

    AuthSucceeded: (
      $: Update<typeof AuthDef>,
      { email }: typeof AuthMessage.cases.AuthSucceeded.Type,
    ) =>
      $.evolve({
        busy: false,
        maybeError: Option.none(),
        password: '',
        maybeSignedInEmail: Option.some(email),
      }),

    AuthFailed: (
      $: Update<typeof AuthDef>,
      { message }: typeof AuthMessage.cases.AuthFailed.Type,
    ) => $.evolve({ busy: false, maybeError: Option.some(message) }),

    SignedOut: ($: Update<typeof AuthDef>) =>
      $.evolve({
        busy: false,
        maybeError: Option.none(),
        password: '',
        maybeSignedInEmail: Option.none(),
      }),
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
