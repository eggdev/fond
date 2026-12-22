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
    ? 'Keep your workouts and streak in sync across devices.'
    : 'Sign in to pick up your workout on this device.';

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

const brandMark = <M>(h: Html.H<M>) =>
  h.a
    .attr('href', '/')
    .class(
      'inline-flex min-h-control items-center gap-2 self-start rounded-control text-title font-semibold tracking-display text-fg focus-visible:shadow-focus',
    )
    .children(
      h.span.attr('aria-hidden', 'true').class('workspace-mark').children(h.span, h.span, h.span),
      'Fond',
    );

export const authCanvas = <M>(h: Html.H<M>) =>
  h.main.class('flex min-h-dvh flex-col items-center justify-center bg-bg px-4 text-fg').style({
    paddingTop: 'calc(16 * var(--spacing) + env(safe-area-inset-top))',
    paddingBottom: 'calc(12 * var(--spacing) + env(safe-area-inset-bottom))',
  });

export const authPanel = <M>(h: Html.H<M>) =>
  h.section.class(
    'w-full overflow-hidden rounded-surface border border-line bg-surface-raised shadow-card',
  );

export const authHeader = <M>(h: Html.H<M>, title: string, description: string) =>
  h.header
    .class('flex flex-col gap-2 border-b border-line bg-surface px-6 pt-4 pb-6')
    .children(
      brandMark(h),
      Typography.h1(h).children(title),
      WebCard.cardDescription(h).children(description),
    );

export const authContent = <M>(h: Html.H<M>) => h.div.class('flex min-w-0 flex-col gap-4 p-6');

// Skeleton matches the loaded card field heights so the column does not shift when the session check settles.
export const authLoading = <M>(h: Html.H<M>, mode: AuthMode) =>
  authCanvas(h).children(
    h.div
      .attr('aria-busy', 'true')
      .class('flex w-full max-w-md flex-col items-center gap-6')
      .children(
        h.span.attr('role', 'status').class('sr-only').children('Loading…'),
        authPanel(h).children(
          authHeader(h, authTitle(mode), authDescription(mode)),
          authContent(h).children(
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
        authSwitch(h, mode),
      ),
  );
