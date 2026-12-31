import type { AuthMode } from '@features/auth/model/auth';
import * as AuthFrame from '@features/auth/web/auth-frame';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import type { AuthUser } from '@repo/identity/types/auth';
import { AsyncResult } from 'effect/reactivity';
import { Component } from 'effect/ui';
import type { Html } from 'effect/ui/html';

const AuthScreen = Component.lazy('AuthScreen', async () => {
  const feature = await import('@features/auth/web/auth-screens');
  return feature.AuthScreen;
});

type AuthPageEvents<M> = {
  readonly todayHref?: string;
  readonly onAuthenticated?: (user: AuthUser) => M;
  readonly onSignedOut?: () => M;
};

function authPage<M>(h: Html.H<M>, mode: AuthMode, events?: AuthPageEvents<M>) {
  return AuthScreen(h, {
    key: mode,
    props: {
      mode,
      ...(events?.todayHref === undefined ? {} : { todayHref: events.todayHref }),
    },
    ...(events
      ? {
          onEmit: (event) =>
            event._tag === 'Authenticated'
              ? events.onAuthenticated?.(event.user)
              : events.onSignedOut?.(),
        }
      : {}),
    fallback: (result) =>
      AsyncResult.isFailure(result)
        ? AuthFrame.authCanvas(h).children(
            WebAlert.alert(h, {
              variant: 'destructive',
              title: 'Could not load this screen',
              description: 'Reload the app to try again.',
              className: 'w-full max-w-md',
            }),
          )
        : AuthFrame.authLoading(h, mode),
  });
}

/** The sign-in screen. Its code loads on the first visit. */
export const signInPage = <M>(h: Html.H<M>, events?: AuthPageEvents<M>) =>
  authPage(h, 'sign-in', events);

/** The sign-up screen. Its code loads on the first visit. */
export const signUpPage = <M>(h: Html.H<M>, events?: AuthPageEvents<M>) =>
  authPage(h, 'sign-up', events);
