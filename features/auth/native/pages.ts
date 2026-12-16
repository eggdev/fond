import * as Native from '@effect/ui-native/Native';
import * as Auth from '@features/auth/model/auth';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCard from '@repo/design-system/ui/native/card';
import { field } from '@repo/design-system/ui/native/field';
import { screen } from '@repo/design-system/ui/native/screen';
import { scrollArea } from '@repo/design-system/ui/native/scroll-area';
import { separator } from '@repo/design-system/ui/native/separator';
import { skeleton } from '@repo/design-system/ui/native/skeleton';
import { text } from '@repo/design-system/ui/native/text';
import { textField } from '@repo/design-system/ui/native/text-field';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Option } from 'effect';
import { Component } from 'effect/ui';

export const AuthScreen = Native.component({
  ...Auth.authScreenDefinition,
  reads: Theme.nativeThemeReads,
})
  .make({
    ...Auth.authScreenLogic,
    view: (h, model) => {
      const space = NativeTokens.nativeMetrics.spacing;
      const isSignUp = model.mode === 'sign-up';
      const title = isSignUp ? 'Create account' : 'Sign in';
      const description = isSignUp
        ? 'Create an account to sync your household across devices.'
        : 'Sign in with your email and password to continue.';

      if (model.loadingSession) {
        return screen(h).children(
          scrollArea(h).children(
            h.view
              .style({
                gap: space * 4,
                padding: space * 5,
                paddingTop: space * 8,
              })
              .children(
                NativeCard.card(h).children(
                  NativeCard.cardHeader(h).children(
                    Typography.h1(h).children(title),
                    NativeCard.cardDescription(h).children(description),
                  ),
                  NativeCard.cardContent(h).children(
                    h.view
                      .style({ gap: space * 4 })
                      .children(
                        isSignUp && skeleton(h, { height: 14 }),
                        skeleton(h, { height: 14 }),
                        skeleton(h, { height: 14 }),
                        skeleton(h, { height: 10 }),
                      ),
                  ),
                ),
              ),
          ),
        );
      }

      if (Option.isSome(model.maybeSignedInEmail)) {
        const signedInEmail = model.maybeSignedInEmail.value;
        const signOutBusy = model.busyAction === 'sign-out';

        return screen(h).children(
          scrollArea(h).children(
            h.view
              .style({
                gap: space * 4,
                padding: space * 5,
                paddingTop: space * 8,
              })
              .children(
                NativeCard.card(h).children(
                  NativeCard.cardHeader(h).children(
                    Typography.h1(h).children('Signed in'),
                    NativeCard.cardDescription(h).children(
                      'Your session syncs changes across devices.',
                    ),
                  ),
                  NativeCard.cardContent(h).children(
                    h.view.style({ gap: space * 4 }).children(
                      h.view
                        .style({ gap: space })
                        .children(
                          Typography.muted(h).children('Account'),
                          text(h).children(signedInEmail),
                        ),
                      button(h, {
                        label: 'Sign out',
                        variant: 'secondary',
                        disabled: model.busy,
                        loading: signOutBusy,
                        loadingLabel: 'Signing out…',
                        onPress: Auth.AuthMessage.ClickedSignOut(),
                      }),
                    ),
                  ),
                ),
              ),
          ),
        );
      }

      const credentialsBusy = model.busyAction === 'credentials';
      const appleBusy = model.busyAction === 'apple';
      const busyLabel = isSignUp ? 'Creating account…' : 'Signing in…';
      const toggleLabel = isSignUp
        ? 'Already have an account? Sign in'
        : 'Need an account? Create one';

      return screen(h).children(
        scrollArea(h).children(
          h.view
            .style({
              gap: space * 4,
              padding: space * 5,
              paddingTop: space * 8,
            })
            .children(
              NativeCard.card(h).children(
                NativeCard.cardHeader(h).children(
                  Typography.h1(h).children(title),
                  NativeCard.cardDescription(h).children(description),
                ),
                NativeCard.cardContent(h).children(
                  h.view.style({ gap: space * 4 }).children(
                    Option.isSome(model.maybeError) &&
                      NativeAlert.alert(h, {
                        variant: 'destructive',
                        size: 'sm',
                        description: model.maybeError.value,
                      }),
                    model.appleAvailable &&
                      button(h, {
                        label: 'Continue with Apple',
                        variant: 'secondary',
                        disabled: model.busy,
                        loading: appleBusy,
                        loadingLabel: 'Signing in…',
                        onPress: Auth.AuthMessage.ClickedAppleSignIn(),
                      }),
                    model.appleAvailable && separator(h),
                    isSignUp &&
                      field(h, {
                        label: 'Name',
                        htmlFor: 'auth-name',
                        disabled: model.busy,
                        children: textField(h, {
                          label: 'Your name',
                          value: model.name,
                          disabled: model.busy,
                          autoCorrect: false,
                          autoCapitalize: 'words',
                          autoComplete: 'name',
                          textContentType: 'name',
                          returnKeyType: 'next',
                          onUpdate: (value) => Auth.AuthMessage.TypedName({ value }),
                        }),
                      }),
                    field(h, {
                      label: 'Email',
                      htmlFor: 'auth-email',
                      disabled: model.busy,
                      children: textField(h, {
                        label: 'you@example.com',
                        kind: 'email',
                        value: model.email,
                        disabled: model.busy,
                        autoCorrect: false,
                        autoComplete: 'email',
                        textContentType: 'emailAddress',
                        returnKeyType: 'next',
                        onUpdate: (value) => Auth.AuthMessage.TypedEmail({ value }),
                      }),
                    }),
                    field(h, {
                      label: 'Password',
                      htmlFor: 'auth-password',
                      disabled: model.busy,
                      ...(isSignUp ? { description: 'Use at least 8 characters.' } : {}),
                      children: textField(h, {
                        label: isSignUp ? 'At least 8 characters' : 'Your password',
                        kind: 'password',
                        value: model.password,
                        disabled: model.busy,
                        autoCorrect: false,
                        autoComplete: isSignUp ? 'new-password' : 'password',
                        textContentType: isSignUp ? 'newPassword' : 'password',
                        returnKeyType: 'done',
                        onSubmit: () => Auth.AuthMessage.Submitted(),
                        onUpdate: (value) => Auth.AuthMessage.TypedPassword({ value }),
                      }),
                    }),
                    button(h, {
                      label: credentialsBusy ? busyLabel : title,
                      variant: 'primary',
                      disabled: model.busy,
                      loading: credentialsBusy,
                      onPress: Auth.AuthMessage.Submitted(),
                    }),
                  ),
                ),
              ),
              button(h, {
                label: toggleLabel,
                variant: 'ghost',
                disabled: model.busy,
                onPress: Auth.AuthMessage.ToggledMode(),
              }),
            ),
        ),
      );
    },
  })
  .pipe(Component.provide(Auth.AuthCommandsLayer));
