import * as Auth from '@features/auth/model/auth';
import * as AuthFrame from '@features/auth/web/auth-frame';
import { appShortcuts } from '@repo/application/ui/shortcuts';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { field } from '@repo/design-system/ui/web/field';
import { input } from '@repo/design-system/ui/web/input';
import { separator } from '@repo/design-system/ui/web/separator';
import { text } from '@repo/design-system/ui/web/text';
import * as Typography from '@repo/design-system/ui/web/typography';
import { Option } from 'effect';
import { Component } from 'effect/ui';
import { Html, HtmlKeyboard } from 'effect/ui/html';
import { Eye, EyeOff } from 'lucide';

export const AuthScreen = Html.component(Auth.authScreenDefinition)
  .make({
    ...Auth.authScreenLogic,
    view: (h, model) => {
      const isSignUp = model.mode === 'sign-up';
      const title = AuthFrame.authTitle(model.mode);

      if (model.loadingSession) {
        return AuthFrame.authLoading(h, model.mode);
      }

      if (Option.isSome(model.maybeSignedInEmail)) {
        const signedInEmail = model.maybeSignedInEmail.value;

        return AuthFrame.authCanvas(h).children(
          h.section
            .class('flex w-full max-w-md flex-col items-center gap-6')
            .on(
              'keydown',
              HtmlKeyboard.shortcuts([
                {
                  key: appShortcuts['auth.signOut'].key,
                  mod: appShortcuts['auth.signOut'].mod,
                  shift: appShortcuts['auth.signOut'].shift,
                  whileTyping: appShortcuts['auth.signOut'].whileTyping,
                  message: Auth.AuthMessage.ClickedSignOut(),
                },
              ]),
              { preventDefault: true },
            )
            .children(
              AuthFrame.brandMark(h),
              WebCard.card(h, { className: 'w-full' }).children(
                WebCard.cardHeader(h).children(
                  Typography.h1(h).children('Signed in'),
                  WebCard.cardDescription(h).children('Your session syncs changes across devices.'),
                ),
                WebCard.cardContent(h).children(
                  h.div.class('flex flex-col gap-4').children(
                    h.div
                      .class('rounded-control border border-line bg-press px-3 py-2.5')
                      .children(
                        Typography.muted(h).children('Account'),
                        h.div.class('break-all').children(text(h).children(signedInEmail)),
                      ),
                    button(h, {
                      label: 'Sign out',
                      variant: 'secondary',
                      className: 'w-full',
                      shortcut: appShortcuts['auth.signOut'].display,
                      disabled: model.busy,
                      loading: model.busyAction === 'sign-out',
                      loadingLabel: 'Signing out',
                      onPress: Auth.AuthMessage.ClickedSignOut(),
                    }),
                  ),
                ),
              ),
              h.a
                .attr('href', '/')
                .class('text-caption text-accent-text hover:underline focus-visible:shadow-focus')
                .children('Return to workspace'),
            ),
        );
      }

      const busyLabel = isSignUp ? 'Creating account' : 'Signing in';

      return AuthFrame.authCanvas(h).children(
        h.div.class('flex w-full max-w-md flex-col items-center gap-6').children(
          AuthFrame.brandMark(h),
          h.form
            .class('w-full')
            .on('submit', Auth.AuthMessage.Submitted(), { preventDefault: true })
            .on(
              'keydown',
              HtmlKeyboard.shortcuts([
                {
                  key: appShortcuts['auth.submit'].key,
                  mod: appShortcuts['auth.submit'].mod,
                  whileTyping: appShortcuts['auth.submit'].whileTyping,
                  message: Auth.AuthMessage.Submitted(),
                },
              ]),
              { preventDefault: true },
            )
            .children(
              WebCard.card(h).children(
                WebCard.cardHeader(h).children(
                  Typography.h1(h).children(title),
                  WebCard.cardDescription(h).children(AuthFrame.authDescription(model.mode)),
                ),
                WebCard.cardContent(h).children(
                  h.div.class('flex flex-col gap-4').children(
                    Option.isSome(model.maybeError) &&
                      WebAlert.alert(h, {
                        variant: 'destructive',
                        size: 'sm',
                        description: model.maybeError.value,
                      }),
                    model.appleAvailable &&
                      button(h, {
                        label: 'Continue with Apple',
                        variant: 'outline',
                        type: 'button',
                        className: 'w-full',
                        disabled: model.busy,
                        loading: model.busyAction === 'apple',
                        loadingLabel: 'Continuing with Apple',
                        onPress: Auth.AuthMessage.ClickedAppleSignIn(),
                      }),
                    model.appleAvailable && separator(h),
                    isSignUp &&
                      field(h, {
                        label: 'Name',
                        htmlFor: 'auth-name',
                        children: input(h, { disabled: model.busy })
                          .attr('type', 'text')
                          .attr('autocomplete', 'name')
                          .attr('placeholder', 'Alex Rivera')
                          .value(model.name)
                          .on('input', ({ value }) => Auth.AuthMessage.TypedName({ value })),
                      }),
                    field(h, {
                      label: 'Email',
                      htmlFor: 'auth-email',
                      children: input(h, { disabled: model.busy })
                        .attrs({
                          type: 'email',
                          autocomplete: 'email',
                          autocapitalize: 'none',
                          spellcheck: 'false',
                          placeholder: 'alex@example.com',
                        })
                        .value(model.email)
                        .on('input', ({ value }) => Auth.AuthMessage.TypedEmail({ value })),
                    }),
                    field(h, {
                      label: 'Password',
                      htmlFor: 'auth-password',
                      ...(isSignUp ? { description: 'Use at least 8 characters.' } : {}),
                      children: input(h, { disabled: model.busy })
                        .id('auth-password')
                        .attr('type', model.showPassword ? 'text' : 'password')
                        .attr('autocomplete', isSignUp ? 'new-password' : 'current-password')
                        .attr('placeholder', isSignUp ? 'At least 8 characters' : 'Your password')
                        .value(model.password)
                        .on('input', ({ value }) => Auth.AuthMessage.TypedPassword({ value })),
                    }),
                    h.div.class('flex justify-end').children(
                      button(h, {
                        label: model.showPassword ? 'Hide password' : 'Show password',
                        icon: model.showPassword ? EyeOff : Eye,
                        variant: 'ghost',
                        size: 'sm',
                        type: 'button',
                        onPress: Auth.AuthMessage.ToggledPasswordVisibility(),
                      }),
                    ),
                    button(h, {
                      label: title,
                      variant: 'primary',
                      type: 'submit',
                      className: 'w-full',
                      shortcut: appShortcuts['auth.submit'].display,
                      disabled: model.busy,
                      loading: model.busyAction === 'credentials',
                      loadingLabel: busyLabel,
                    }),
                  ),
                ),
              ),
            ),
          AuthFrame.authSwitch(h, model.mode),
        ),
      );
    },
  })
  .pipe(Component.provide(Auth.AuthCommandsLayer));
