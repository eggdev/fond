import * as Native from '@effect/ui-native/Native';
import * as Auth from '@features/auth/model/auth';
import * as Controls from '@features/auth/native/presentation/controls';
import * as NativeApp from '@repo/application/ui/native';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as Alert from '@repo/design-system/ui/native/alert';
import { button } from '@repo/design-system/ui/native/button';
import * as Card from '@repo/design-system/ui/native/card';
import { field } from '@repo/design-system/ui/native/field';
import { heading } from '@repo/design-system/ui/native/heading';
import { screen } from '@repo/design-system/ui/native/screen';
import { skeleton } from '@repo/design-system/ui/native/skeleton';
import { textField } from '@repo/design-system/ui/native/text-field';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Option } from 'effect';
import { Component } from 'effect/ui';

const { nativeMetrics: m } = NativeTokens;
type AuthModel = typeof Auth.authScreenDefinition.model.Type;

const account = Controls.AuthDef.fragment((h, model: AuthModel, email: string) =>
  Card.card(h).children(
    Card.cardHeader(h).children(
      heading(h).children('Signed in'),
      Card.cardDescription(h).children(email),
    ),
    Card.cardContent(h).children(
      h.view.style({ gap: m.spacing * 3 }).children(
        Controls.AuthLink(h, {
          props: { target: h.props.returnToWorkout ? 'back' : 'today', disabled: model.busy },
        }),
        button(h, {
          element: h.view.style({ minHeight: m.controlHeight }),
          label: 'Sign out',
          variant: 'secondary',
          loading: model.busy,
          loadingLabel: 'Signing out…',
          onPress: Auth.AuthMessage.ClickedSignOut(),
        }),
      ),
    ),
  ),
);

const loading = Controls.AuthDef.fragment((h) =>
  h.view
    .prop('accessible', true)
    .prop('accessibilityLabel', 'Checking your account')
    .prop('accessibilityState', { busy: true })
    .style({ gap: m.spacing * 4 })
    .children(
      h.props.mode === 'sign-up' && skeleton(h, { height: 16 }),
      skeleton(h, { height: 16 }),
      skeleton(h, { height: 16 }),
      skeleton(h, { height: 11 }),
    ),
);

function refusal(message: string, signUp: boolean) {
  if (message === 'Could not reach the authentication server.') {
    return 'Fond couldn’t connect. Check your connection and try again.';
  }
  if (/already (exists|registered|in use)/iu.test(message)) {
    return 'This email already has an account. Sign in instead.';
  }
  if (/invalid email or password/iu.test(message)) {
    return 'Invalid email or password. Check both and try again.';
  }
  return signUp
    ? 'Fond couldn’t create your account. Check your details and try again.'
    : 'Fond couldn’t sign you in. Check your details and try again.';
}

const credentials = Controls.AuthDef.fragment((h, model: AuthModel) => {
  const isSignUp = h.props.mode === 'sign-up';
  const error = Option.getOrUndefined(model.maybeError);
  return Controls.FieldOrder(h, {
    view: (order) =>
      h.view.style({ gap: m.spacing * 4 }).children(
        isSignUp &&
          field(h, {
            label: 'Name',
            error: model.invalidField === 'name' ? error : undefined,
            children: order.input(
              textField(h, {
                label: 'Name',
                value: model.name,
                disabled: model.busy,
                onUpdate: (value) => Auth.AuthMessage.TypedName({ value }),
              })
                .ref(Native.ref('name'))
                .placeholder('Your name')
                .prop('autoCapitalize', 'words'),
              'name',
              'email',
            ),
          }),
        field(h, {
          label: 'Email',
          error: model.invalidField === 'email' ? error : undefined,
          children: order.input(
            textField(h, {
              label: 'Email',
              kind: 'email',
              value: model.email,
              disabled: model.busy,
              onUpdate: (value) => Auth.AuthMessage.TypedEmail({ value }),
            })
              .ref(Native.ref('email'))
              .placeholder('you@example.com')
              .prop('autoCorrect', false),
            'email',
            'password',
          ),
        }),
        field(h, {
          label: 'Password',
          error: model.invalidField === 'password' ? error : undefined,
          description: isSignUp ? 'Use at least 8 characters.' : undefined,
          children: order.input(
            textField(h, {
              label: 'Password',
              kind: 'password',
              value: model.password,
              disabled: model.busy,
              onUpdate: (value) => Auth.AuthMessage.TypedPassword({ value }),
            })
              .ref(Native.ref('password'))
              .placeholder(isSignUp ? 'Choose a password' : 'Your password')
              .prop('autoCorrect', false)
              .prop('returnKeyType', 'go')
              .prop('submitBehavior', 'blurAndSubmit')
              .on('submit', Auth.AuthMessage.Submitted()),
            'password',
          ),
        }),
        error !== undefined &&
          model.invalidField === null &&
          Alert.alert(h, {
            variant: 'destructive',
            size: 'sm',
            description: refusal(error, isSignUp),
          }),
        button(h, {
          element: h.view.style({ minHeight: m.controlHeight }),
          label: isSignUp ? 'Create account' : 'Sign in',
          variant: 'primary',
          loading: model.busy,
          loadingLabel: isSignUp ? 'Creating account…' : 'Signing in…',
          onPress: Auth.AuthMessage.Submitted(),
        }),
      ),
  });
});

const form = Controls.AuthDef.fragment((h, model: AuthModel) => {
  const isSignUp = h.props.mode === 'sign-up';
  return h.view.style({ gap: m.spacing * 3 }).children(
    Card.card(h).children(
      Card.cardHeader(h).children(
        heading(h).children(isSignUp ? 'Create account' : 'Sign in'),
        Card.cardDescription(h).children(
          isSignUp
            ? 'Keep your workouts and streak in sync across devices.'
            : 'Sign in to pick up your workout on this device.',
        ),
      ),
      Card.cardContent(h).children(model.loadingSession ? loading(h) : credentials(h, model)),
    ),
    h.view
      .style({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        flexWrap: 'wrap',
      })
      .children(
        Typography.muted(h).children(isSignUp ? 'Already have an account?' : 'New to Fond?'),
        Controls.AuthLink(h, {
          props: {
            target: isSignUp ? 'sign-in' : 'sign-up',
            disabled: model.busy || model.loadingSession,
          },
        }),
      ),
  );
});

export const AuthScreen = Controls.AuthDef.make({
  ...Auth.withValidationFocus((id) => NativeApp.focusInput.make({ id })),
  view: (h, model) =>
    screen(h).children(
      h.scroll
        .prop('automaticallyAdjustKeyboardInsets', true)
        .prop('keyboardShouldPersistTaps', 'handled')
        .style({ flex: 1 })
        .contentContainerStyle({
          flexGrow: 1,
          justifyContent: 'center',
          alignItems: 'center',
          padding: m.spacing * (h.reads.theme.isWide ? 8 : 4),
        })
        .children(
          h.view
            .style({ width: '100%', maxWidth: m.spacing * 112 })
            .children(
              Option.isSome(model.maybeSignedInEmail)
                ? account(h, model, model.maybeSignedInEmail.value)
                : form(h, model),
            ),
        ),
    ),
}).pipe(Component.provide(Auth.AuthCommandsLayer));
