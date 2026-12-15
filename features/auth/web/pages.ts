import type { AuthMode } from '@features/auth/model/auth';
import * as AuthFrame from '@features/auth/web/auth-frame';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { AsyncResult } from 'effect/reactivity';
import { Component } from 'effect/ui';
import type { Html } from 'effect/ui/html';

const AuthScreen = Component.lazy('AuthScreen', async () => {
  const feature = await import('@features/auth/web/auth-screens');
  return feature.AuthScreen;
});

function authPage<M>(h: Html.H<M>, mode: AuthMode) {
  return AuthScreen(h, {
    key: mode,
    props: { mode },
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
export const signInPage = <M>(h: Html.H<M>) => authPage(h, 'sign-in');

/** The sign-up screen. Its code loads on the first visit. */
export const signUpPage = <M>(h: Html.H<M>) => authPage(h, 'sign-up');
