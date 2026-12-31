import * as Auth from '@features/auth/model/auth';
import * as AuthFrame from '@features/auth/web/auth-frame';
import { appShortcuts } from '@repo/application/ui/shortcuts';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { button } from '@repo/design-system/ui/web/button';
import { field } from '@repo/design-system/ui/web/field';
import { input } from '@repo/design-system/ui/web/input';
import { separator } from '@repo/design-system/ui/web/separator';
import { text } from '@repo/design-system/ui/web/text';
import * as Typography from '@repo/design-system/ui/web/typography';
import type { SavedProfile } from '@repo/identity/types/auth';
import { Option } from 'effect';
import { Component } from 'effect/ui';
import { Html, HtmlCommand, HtmlKeyboard } from 'effect/ui/html';

const fields = {
  name: Html.ref('auth-name', 'input'),
  email: Html.ref('auth-email', 'input'),
  password: Html.ref('auth-password', 'input'),
};

function renderSavedProfilesList(
  h: Html.H<typeof Auth.AuthMessage.Type>,
  profiles: ReadonlyArray<SavedProfile>,
  activeUserId: string | null,
  busy: boolean,
  switchingUserId: string | null,
) {
  const switchable = profiles.filter((entry) => entry.user.id !== activeUserId && entry.hasToken);
  if (switchable.length === 0) {
    return null;
  }
  return h.div.class('flex flex-col gap-2').children(
    Typography.muted(h).children('Switch profile'),
    ...switchable.map((entry) =>
      h.div
        .key(entry.user.id)
        .class(
          'flex items-center justify-between gap-2 rounded-control border border-line px-3 py-2',
        )
        .children(
          h.div
            .class('min-w-0 flex-1')
            .children(
              h.div.class('truncate text-label font-medium text-fg').children(entry.user.name),
              h.div.class('truncate text-caption text-fg-muted').children(entry.user.email),
            ),
          h.div.class('flex shrink-0 items-center gap-1.5').children(
            button(h, {
              label: 'Switch profile',
              loadingLabel: 'Switching…',
              loading: switchingUserId === entry.user.id,
              variant: 'secondary',
              size: 'sm',
              disabled: busy,
              onPress: Auth.AuthMessage.ClickedSwitchProfile({ userId: entry.user.id }),
            }),
            button(h, {
              label: 'Remove profile',
              variant: 'ghost',
              size: 'sm',
              disabled: busy,
              onPress: Auth.AuthMessage.ClickedRemoveProfile({ userId: entry.user.id }),
            }),
          ),
        ),
    ),
  );
}

type AuthModelState = typeof Auth.authScreenDefinition.model.Type;

function renderSignedInView(
  h: Html.H<typeof Auth.AuthMessage.Type>,
  model: AuthModelState,
  signedInEmail: string,
  todayHref: string,
) {
  const activeUser = Option.getOrUndefined(model.activeUser);
  const error = Option.getOrUndefined(model.maybeError);
  const switchableProfiles = renderSavedProfilesList(
    h,
    model.profiles,
    activeUser?.id ?? null,
    model.busy,
    model.switchingUserId,
  );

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
            error !== undefined &&
              WebAlert.alert(h, {
                variant: 'destructive',
                size: 'sm',
                description: error,
              }),
            h.div
              .class('flex flex-col gap-1')
              .children(
                Typography.muted(h).children('Account'),
                h.div.class('break-all').children(text(h).children(signedInEmail)),
              ),
            switchableProfiles !== null && separator(h),
            switchableProfiles,
            button(h, {
              label: 'Add profile',
              variant: 'outline',
              className: 'w-full',
              disabled: model.busy,
              onPress: Auth.AuthMessage.ClickedAddProfile(),
            }),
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
          .attr('href', todayHref)
          .class(
            'inline-flex items-center text-caption text-accent-text hover:underline focus-visible:shadow-focus pointer-coarse:min-h-control',
          )
          .children('Back to Today'),
      ),
  );
}

function renderAuthFormView(
  h: Html.H<typeof Auth.AuthMessage.Type>,
  model: AuthModelState,
  mode: Auth.AuthMode,
) {
  const isSignUp = mode === 'sign-up' && !model.addingProfile;
  const title = model.addingProfile ? 'Add another profile' : AuthFrame.authTitle(mode);
  const busyLabel = isSignUp ? 'Creating account…' : 'Signing in…';
  const idleLabel = model.addingProfile ? 'Sign in' : title;
  const submitLabel = model.busy ? busyLabel : idleLabel;
  const error = Option.getOrUndefined(model.maybeError);
  const savedProfiles = model.addingProfile
    ? null
    : renderSavedProfilesList(h, model.profiles, null, model.busy, model.switchingUserId);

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
            AuthFrame.authHeader(
              h,
              title,
              model.addingProfile
                ? 'Sign in to another profile on this device without signing out.'
                : AuthFrame.authDescription(mode),
            ),
            AuthFrame.authContent(h).children(
              error !== undefined &&
                model.invalidField === null &&
                WebAlert.alert(h, {
                  variant: 'destructive',
                  size: 'sm',
                  description: error,
                }),
              savedProfiles,
              savedProfiles !== null && separator(h),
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
              model.addingProfile &&
                button(h, {
                  label: 'Back to account',
                  variant: 'ghost',
                  className: 'w-full',
                  disabled: model.busy,
                  onPress: Auth.AuthMessage.ClickedCancelAddProfile(),
                }),
            ),
          ),
        ),
      !model.addingProfile && AuthFrame.authSwitch(h, mode),
    ),
  );
}

export const AuthScreen = Html.component(Auth.authScreenDefinition)
  .make({
    ...Auth.withValidationFocus((key) => HtmlCommand.focus(fields[key], () => Component.noop)),
    view: (h, model) => {
      if (model.loadingSession) {
        return AuthFrame.authLoading(h, h.props.mode);
      }
      if (Option.isSome(model.maybeSignedInEmail) && !model.addingProfile) {
        return renderSignedInView(
          h,
          model,
          model.maybeSignedInEmail.value,
          h.props.todayHref ?? '/',
        );
      }
      return renderAuthFormView(h, model, h.props.mode);
    },
  })
  .pipe(Component.provide(Auth.AuthCommandsLayer));
