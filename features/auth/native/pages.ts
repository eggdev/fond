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

const savedProfiles = Controls.AuthDef.fragment((h, model: AuthModel) => {
  const activeId = Option.isSome(model.activeUser) ? model.activeUser.value.id : null;
  const switchable = model.profiles.filter((entry) => entry.user.id !== activeId && entry.hasToken);
  if (switchable.length === 0) {
    return null;
  }
  const t = h.reads.theme;
  return h.view.style({ gap: m.spacing * 2 }).children(
    Typography.small(h).children('Switch profile'),
    ...switchable.map((entry) =>
      h.view
        .key(entry.user.id)
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: m.spacing * 2,
          borderWidth: m.hairline,
          borderColor: t.line,
          borderRadius: m.radiusControl,
          padding: m.spacing * 3,
        })
        .children(
          h.view
            .style({ flex: 1, gap: m.spacing })
            .children(
              Typography.large(h).prop('numberOfLines', 1).children(entry.user.name),
              Typography.muted(h).prop('numberOfLines', 1).children(entry.user.email),
            ),
          h.view.style({ flexDirection: 'row', gap: m.spacing * 2 }).children(
            button(h, {
              element: h.view.style({ minHeight: m.controlHeight }),
              label: 'Switch profile',
              variant: 'secondary',
              loading: model.switchingUserId === entry.user.id,
              loadingLabel: 'Switching…',
              disabled: model.busy,
              onPress: Auth.AuthMessage.ClickedSwitchProfile({ userId: entry.user.id }),
            }),
            button(h, {
              element: h.view.style({ minHeight: m.controlHeight }),
              label: 'Remove profile',
              variant: 'ghost',
              disabled: model.busy,
              onPress: Auth.AuthMessage.ClickedRemoveProfile({ userId: entry.user.id }),
            }),
          ),
        ),
    ),
  );
});

const account = Controls.AuthDef.fragment((h, model: AuthModel, email: string) => {
  const error = Option.getOrUndefined(model.maybeError);
  const activeName = Option.isSome(model.activeUser) ? model.activeUser.value.name : undefined;
  return Card.card(h).children(
    Card.cardHeader(h).children(
      heading(h).children('Signed in'),
      Card.cardDescription(h).children(
        activeName && activeName !== email ? `${activeName} · ${email}` : email,
      ),
    ),
    Card.cardContent(h).children(
      h.view.style({ gap: m.spacing * 3 }).children(
        error !== undefined &&
          Alert.alert(h, {
            variant: 'destructive',
            size: 'sm',
            description: error,
          }),
        Controls.AuthLink(h, {
          props: { target: h.props.returnToWorkout ? 'back' : 'today', disabled: model.busy },
        }),
        savedProfiles(h, model),
        button(h, {
          element: h.view.style({ minHeight: m.controlHeight }),
          label: 'Add profile',
          variant: 'outline',
          disabled: model.busy,
          onPress: Auth.AuthMessage.ClickedAddProfile(),
        }),
        button(h, {
          element: h.view.style({ minHeight: m.controlHeight }),
          label: 'Sign out',
          variant: 'secondary',
          loading: model.busy && model.switchingUserId === null,
          loadingLabel: 'Signing out…',
          onPress: Auth.AuthMessage.ClickedSignOut(),
        }),
      ),
    ),
  );
});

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
  const isSignUp = h.props.mode === 'sign-up' && !model.addingProfile;
  const error = Option.getOrUndefined(model.maybeError);
  return Controls.FieldOrder(h, {
    view: (order) =>
      h.view.style({ gap: m.spacing * 4 }).children(
        !model.addingProfile && savedProfiles(h, model),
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
          loading: model.busy && model.switchingUserId === null,
          loadingLabel: isSignUp ? 'Creating account…' : 'Signing in…',
          onPress: Auth.AuthMessage.Submitted(),
        }),
        model.addingProfile &&
          button(h, {
            element: h.view.style({ minHeight: m.controlHeight }),
            label: 'Back to account',
            variant: 'ghost',
            disabled: model.busy,
            onPress: Auth.AuthMessage.ClickedCancelAddProfile(),
          }),
      ),
  });
});

function formCopy(isSignUp: boolean, addingProfile: boolean) {
  if (addingProfile) {
    return {
      headingText: 'Add another profile',
      descText: 'Sign in to another profile on this device without signing out.',
    };
  }
  if (isSignUp) {
    return {
      headingText: 'Create account',
      descText: 'Keep your workouts and streak in sync across devices.',
    };
  }
  return {
    headingText: 'Sign in',
    descText: 'Sign in to pick up your workout on this device.',
  };
}

const form = Controls.AuthDef.fragment((h, model: AuthModel) => {
  const isSignUp = h.props.mode === 'sign-up' && !model.addingProfile;
  const { headingText, descText } = formCopy(isSignUp, model.addingProfile);
  return h.view.style({ gap: m.spacing * 3 }).children(
    Card.card(h).children(
      Card.cardHeader(h).children(
        heading(h).children(headingText),
        Card.cardDescription(h).children(descText),
      ),
      Card.cardContent(h).children(model.loadingSession ? loading(h) : credentials(h, model)),
    ),
    !model.addingProfile &&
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
              Option.isSome(model.maybeSignedInEmail) && !model.addingProfile
                ? account(h, model, model.maybeSignedInEmail.value)
                : form(h, model),
            ),
        ),
    ),
}).pipe(Component.provide(Auth.AuthCommandsLayer));
