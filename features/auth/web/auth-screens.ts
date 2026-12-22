import * as Auth from '@features/auth/model/auth';
import * as AuthFrame from '@features/auth/web/auth-frame';
import { appShortcuts } from '@repo/application/ui/shortcuts';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { button } from '@repo/design-system/ui/web/button';
import { field } from '@repo/design-system/ui/web/field';
import { input } from '@repo/design-system/ui/web/input';
import { text } from '@repo/design-system/ui/web/text';
import * as Typography from '@repo/design-system/ui/web/typography';
import { Option } from 'effect';
import { Component } from 'effect/ui';
import { Html, HtmlCommand, HtmlKeyboard } from 'effect/ui/html';

const fields = {
  name: Html.ref('auth-name', 'input'),
  email: Html.ref('auth-email', 'input'),
  password: Html.ref('auth-password', 'input'),
};

export const AuthScreen = Html.component(Auth.authScreenDefinition)
  .make({
    ...Auth.withValidationFocus((key) => HtmlCommand.focus(fields[key], () => Component.noop)),
    view: (h, model) => {
      const isSignUp = h.props.mode === 'sign-up';
      const title = AuthFrame.authTitle(h.props.mode);

      if (model.loadingSession) {
        return AuthFrame.authLoading(h, h.props.mode);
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
              AuthFrame.authPanel(h).children(
                AuthFrame.authHeader(h, 'Signed in', 'Your workouts sync across devices.'),
                AuthFrame.authContent(h).children(
                  h.div
                    .class('flex flex-col gap-1')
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
                    onPress: Auth.AuthMessage.ClickedSignOut(),
                  }),
                ),
              ),
              h.a
                .attr('href', '/')
                .class(
                  'inline-flex items-center text-caption text-accent-text hover:underline focus-visible:shadow-focus pointer-coarse:min-h-control',
                )
                .children('Back to Today'),
            ),
        );
      }

      const busyLabel = isSignUp ? 'Creating account…' : 'Signing in…';
      const submitLabel = model.busy ? busyLabel : title;
      const error = Option.getOrUndefined(model.maybeError);

      return AuthFrame.authCanvas(h).children(
        h.div.class('flex w-full max-w-md flex-col items-center gap-6').children(
          h.form
            .attr('aria-label', title)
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
              AuthFrame.authPanel(h).children(
                AuthFrame.authHeader(h, title, AuthFrame.authDescription(h.props.mode)),
                AuthFrame.authContent(h).children(
                  error !== undefined &&
                    model.invalidField === null &&
                    WebAlert.alert(h, {
                      variant: 'destructive',
                      size: 'sm',
                      description: error,
                    }),
                  isSignUp &&
                    field(h, {
                      label: 'Name',
                      htmlFor: 'auth-name',
                      error: model.invalidField === 'name' ? error : undefined,
                      children: input(h, { disabled: model.busy })
                        .ref(fields.name)
                        .attr('name', 'name')
                        .attr('type', 'text')
                        .attr('autocomplete', 'name')
                        .attr('placeholder', 'Ada Lovelace')
                        .value(model.name)
                        .on('input', ({ value }) => Auth.AuthMessage.TypedName({ value })),
                    }),
                  field(h, {
                    label: 'Email',
                    htmlFor: 'auth-email',
                    error: model.invalidField === 'email' ? error : undefined,
                    children: input(h, { disabled: model.busy })
                      .ref(fields.email)
                      .attr('name', 'email')
                      .attr('type', 'email')
                      .attr('autocomplete', 'email')
                      .attr('placeholder', 'name@company.com')
                      .value(model.email)
                      .on('input', ({ value }) => Auth.AuthMessage.TypedEmail({ value })),
                  }),
                  field(h, {
                    label: 'Password',
                    htmlFor: 'auth-password',
                    error: model.invalidField === 'password' ? error : undefined,
                    ...(isSignUp ? { description: 'Use at least 8 characters.' } : {}),
                    children: input(h, { disabled: model.busy })
                      .ref(fields.password)
                      .attr('name', 'password')
                      .attr('type', 'password')
                      .attr('autocomplete', isSignUp ? 'new-password' : 'current-password')
                      .attr('placeholder', isSignUp ? 'At least 8 characters' : 'Your password')
                      .value(model.password)
                      .on('input', ({ value }) => Auth.AuthMessage.TypedPassword({ value })),
                  }),
                  button(h, {
                    label: submitLabel,
                    variant: 'primary',
                    className: 'w-full',
                    shortcut: appShortcuts['auth.submit'].display,
                    disabled: model.busy,
                    loading: model.busy,
                    type: 'submit',
                  }),
                ),
              ),
            ),
          AuthFrame.authSwitch(h, h.props.mode),
        ),
      );
    },
  })
  .pipe(Component.provide(Auth.AuthCommandsLayer));
