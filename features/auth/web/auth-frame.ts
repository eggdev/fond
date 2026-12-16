import type { AuthMode } from '@features/auth/model/auth';
import { AppRoute } from '@repo/application/ui/routes';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import * as Typography from '@repo/design-system/ui/web/typography';
import type { Html } from 'effect/ui/html';

export const authTitle = (mode: AuthMode) => (mode === 'sign-up' ? 'Create account' : 'Sign in');

export const authDescription = (mode: AuthMode) =>
  mode === 'sign-up'
    ? 'Create an account to sync your workspace across devices.'
    : 'Sign in with your email and password to continue.';

export const authSwitch = <M>(h: Html.H<M>, mode: AuthMode) =>
  h.div.class('flex items-center gap-1 text-caption text-fg-muted').children(
    mode === 'sign-up' ? 'Already have an account?' : 'Need an account?',
    button(h, {
      label: mode === 'sign-up' ? 'Sign in' : 'Sign up',
      variant: 'link',
      size: 'sm',
      element: h.a.attr(
        'href',
        mode === 'sign-up' ? AppRoute.SignIn.href() : AppRoute.SignUp.href(),
      ),
    }),
  );

export const brandMark = <M>(h: Html.H<M>) =>
  h.a
    .attr('href', '/')
    .class(
      'inline-flex items-center gap-2 rounded-control text-label font-semibold text-fg focus-visible:shadow-focus',
    )
    .children(
      h.span.attr('aria-hidden', 'true').class('inline-block size-2.5 rounded-pill bg-accent'),
      'Clutch',
    );

export const authCanvas = <M>(h: Html.H<M>) =>
  h.main.class('flex min-h-dvh flex-col items-center justify-center bg-bg px-4 py-12');

// Skeleton matches the loaded card field heights so the column does not shift when the session check settles.
export const authLoading = <M>(h: Html.H<M>, mode: AuthMode) =>
  authCanvas(h).children(
    h.div
      .attr('aria-busy', 'true')
      .class('flex w-full max-w-md flex-col items-center gap-6')
      .children(
        h.span.attr('role', 'status').class('sr-only').children('Loading…'),
        brandMark(h),
        WebCard.card(h, { className: 'w-full' }).children(
          WebCard.cardHeader(h).children(
            Typography.h1(h).children(authTitle(mode)),
            WebCard.cardDescription(h).children(authDescription(mode)),
          ),
          WebCard.cardContent(h).children(
            h.div
              .class('flex flex-col gap-4')
              .children(
                mode === 'sign-up' && skeleton(h, { height: 14 }),
                skeleton(h, { height: 14 }),
                mode === 'sign-up'
                  ? h.div
                      .class('flex flex-col gap-2')
                      .children(skeleton(h, { height: 14 }), skeleton(h, { height: 4, width: 40 }))
                  : skeleton(h, { height: 14 }),
                skeleton(h, { height: 9 }),
              ),
          ),
        ),
        authSwitch(h, mode),
      ),
  );
