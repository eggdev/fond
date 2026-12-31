import { OpenAuth } from '@features/auth/gate';
import * as Pages from '@features/auth/web/pages';
import { studioThemeButton } from '@features/workout/web/studio-theme-button';
import { AppRoute } from '@repo/application/ui/routes';
import { appShortcuts } from '@repo/application/ui/shortcuts';
import * as BrowserExit from '@repo/design-system/ui/browser-exit';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { button } from '@repo/design-system/ui/web/button';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { screen } from '@repo/design-system/ui/web/screen';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import * as Workspace from '@repo/design-system/ui/web/workspace';
import * as IdentityTypes from '@repo/identity/types/auth';
import * as SessionCmd from '@repo/identity/ui/session-command';
import { PendingCount } from '@repo/sync/ui/pending-count';
import { Reports } from '@repo/sync/ui/reports';
import { Effect, Layer, Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Command, Component, Head, Router, UiSchema } from 'effect/ui';
import { Html, HtmlSubscription } from 'effect/ui/html';
import { Dumbbell, LayoutGrid, LogIn, UserPlus, UserRound } from 'lucide';

import { SaveStudio } from '@/lib/studio';
import { MarketingHome } from '@/src/marketing-home';

const WorkoutScreen = Component.lazy('WorkoutScreen', async () => {
  const feature = await import('@features/workout/web/workout-screen');
  return feature.WorkoutScreen;
});
const Gallery = import.meta.env.DEV
  ? Component.lazy('ComponentGallery', async () => {
      const { Gallery: loaded } = await import('@/src/gallery');
      return loaded;
    })
  : null;
/** The gallery in its own shape while its code loads: the title, the summary and a grid of cards. */
const galleryLoading = <M>(h: Html.H<M>) =>
  h.div
    .attr('role', 'status')
    .class('@container flex min-h-dvh flex-col gap-4 p-10')
    .children(
      h.span.class('sr-only').children('Loading gallery…'),
      skeleton(h, { height: 10, width: 80, className: 'max-w-full' }),
      skeleton(h, { height: 5, width: 144, className: 'max-w-full' }),
      h.div
        .class('grid grid-cols-1 gap-4 pt-4 @xl:grid-cols-2 @4xl:grid-cols-3')
        .children(
          [0, 1, 2, 3, 4, 5].map((index) => skeleton(h, { height: 40 }).key(String(index))),
        ),
    );

const notFound = <M>(h: Html.H<M>) =>
  Workspace.collection(h, {
    title: 'Page not found',
    children: emptyState(h, {
      title: 'This link is unavailable',
      description: 'Return to Today to find your workout.',
      action: button(h, {
        label: 'Go home',
        variant: 'primary',
        element: h.a.attr('href', AppRoute.Home.href()),
      }),
    }),
  });

function gallery<M>(h: Html.H<M>, onRetry: M, name?: string) {
  if (Gallery === null) {
    return notFound(h);
  }
  return Gallery(h, {
    props: { name },
    fallback: (result) =>
      AsyncResult.isFailure(result)
        ? h.div.class('flex min-h-dvh flex-col items-start gap-3 p-10').children(
            WebAlert.alert(h, {
              variant: 'destructive',
              title: 'Could not load the gallery',
              className: 'max-w-md',
            }),
            button(h, { label: 'Retry', variant: 'secondary', size: 'sm', onPress: onRetry }),
          )
        : galleryLoading(h),
  });
}

const workoutLoading = <M>(h: Html.H<M>) =>
  Workspace.collection(h, {
    title: 'Today',
    children: h.div
      .attr('role', 'status')
      .class('flex flex-col gap-4 pt-4')
      .children(
        h.span.class('sr-only').children('Loading workout…'),
        skeleton(h, { height: 28 }),
        skeleton(h, { height: 24 }),
        skeleton(h, { height: 14 }),
        skeleton(h, { height: 14 }),
      ),
  });

const appName = 'Fond';
const destinations: ReadonlyArray<{
  label: string;
  href: string;
  icon?: typeof Dumbbell;
}> = [{ label: 'Today', href: AppRoute.Workout.href(), icon: Dumbbell }];

function titleFor(route: typeof AppRoute.Type): string {
  if (Gallery === null && (route._tag === 'Gallery' || route._tag === 'GalleryDemo')) {
    return `Page not found · ${appName}`;
  }
  return AppRoute.match(route, {
    Gallery: () => `Gallery · ${appName}`,
    GalleryDemo: ({ params }) => `${params.name} · ${appName}`,
    Home: () => `${appName} — Science-backed home training`,
    SignIn: () => `Sign in · ${appName}`,
    SignUp: () => `Sign up · ${appName}`,
    Workout: () => `Today · ${appName}`,
    NotFound: () => `Page not found · ${appName}`,
  });
}

class ReloadPage extends Command.Service<ReloadPage>()('app/ReloadPage', {}) {
  static readonly layer = this.toLayer(
    Effect.succeed(() =>
      Effect.sync(() => {
        if (typeof window !== 'undefined') {
          window.location.reload();
        }
      }),
    ),
  );
}

const AppMessage = UiSchema.TaggedEnum({
  ChangedRoute: { route: AppRoute },
  ChangedStudio: { dark: Schema.Boolean },
  ClickedReload: {},
  ClickedSignIn: {},
  ClickedSignUp: {},
  CheckedSession: SessionCmd.SessionCheckPayload.fields,
  Authenticated: { user: IdentityTypes.AuthUser },
  SignedOut: {},
});

function workspaceDestinationsFor(
  route: typeof AppRoute.Type,
  path: string | undefined,
  signedInUser: IdentityTypes.AuthUser | null,
) {
  const accountLinks =
    signedInUser === null
      ? [
          { label: 'Sign in', href: AppRoute.SignIn.href(), icon: LogIn },
          { label: 'Sign up', href: AppRoute.SignUp.href(), icon: UserPlus },
        ]
      : [{ label: signedInUser.name, href: AppRoute.SignIn.href(), icon: UserRound }];
  return [
    ...destinations.map((item) => ({ ...item, active: item.href === path })),
    ...(Gallery === null
      ? []
      : [
          {
            label: 'Gallery',
            href: AppRoute.Gallery.href(),
            icon: LayoutGrid,
            active: route._tag === 'Gallery',
          },
        ]),
    ...accountLinks,
  ];
}
function workout(h: Html.H<typeof AppMessage.Type>, dark: boolean) {
  return WorkoutScreen(h, {
    props: { initialStudioDark: dark },
    onEmit: { ChangedStudio: (choice) => AppMessage.ChangedStudio(choice) },
    fallback: (result) =>
      AsyncResult.isFailure(result)
        ? screen(h).children(
            emptyState(h, {
              tone: 'error',
              title: 'Could not load your workout',
              description: 'Check your connection and try again.',
              action: button(h, {
                label: 'Retry',
                variant: 'secondary',
                onPress: AppMessage.ClickedReload(),
              }),
            }),
          )
        : workoutLoading(h),
  });
}

export const App = Html.component({
  name: 'App',
  queries: {
    reports: { query: Reports, args: () => ({}), restore: false },
    pending: { query: PendingCount, args: () => ({}), restore: false },
  },
  props: Schema.Struct({ route: AppRoute, dark: Schema.Boolean }),
  model: Schema.Struct({
    route: AppRoute,
    dark: Schema.Boolean,
    sessionChecked: Schema.Boolean,
    authRequired: Schema.Boolean,
    signedInUser: Schema.NullOr(IdentityTypes.AuthUser),
  }),
  message: AppMessage,
})
  .make({
    init: ($) =>
      $.set({
        route: $.props.route,
        dark: $.props.dark,
        sessionChecked: false,
        authRequired: !import.meta.env.DEV,
        signedInUser: null,
      }).run(
        SessionCmd.SessionCommand.make({ action: 'check' }).pipe(
          Command.map((res) => AppMessage.CheckedSession(res)),
        ),
      ),
    update: {
      ChangedRoute: ($, { route }) => $.evolve({ route }),
      ChangedStudio: ($, { dark }) => $.evolve({ dark }).run(SaveStudio.make({ dark })),
      ClickedReload: ($) => $.run(ReloadPage.make()),
      ClickedSignIn: ($) => $.run(OpenAuth.make({ mode: 'sign-in' })),
      ClickedSignUp: ($) => $.run(OpenAuth.make({ mode: 'sign-up' })),
      CheckedSession: ($, { signedInUser, authRequired }) =>
        $.evolve({ sessionChecked: true, signedInUser, authRequired }),
      Authenticated: ($, { user }) => {
        const wasGated = $.model.authRequired && $.model.signedInUser === null;
        const next = $.evolve({ sessionChecked: true, signedInUser: user });
        return wasGated
          ? next.run(SessionCmd.SessionCommand.make({ action: 'restart' }).pipe(Command.asNoop))
          : next;
      },
      SignedOut: ($) => $.evolve({ signedInUser: null }),
    },
    subscriptions: ({ model }) => [
      Router.subscription(AppRoute, model.route, (route) => AppMessage.ChangedRoute({ route })),
      HtmlSubscription.keySequences([
        {
          keys: appShortcuts['auth.signIn'].keys,
          whileTyping: appShortcuts['auth.signIn'].whileTyping,
          message: AppMessage.ClickedSignIn(),
        },
        {
          keys: appShortcuts['auth.signUp'].keys,
          whileTyping: appShortcuts['auth.signUp'].whileTyping,
          message: AppMessage.ClickedSignUp(),
        },
      ]),
    ],
    head: ({ model }) => [Head.title(titleFor(model.route))],
    view: (h, model) => {
      const { route, dark, sessionChecked, authRequired, signedInUser } = model;
      const authEvents = {
        todayHref: AppRoute.Workout.href(),
        onAuthenticated: (user: IdentityTypes.AuthUser) => AppMessage.Authenticated({ user }),
        onSignedOut: () => AppMessage.SignedOut(),
      };
      const isWorkoutRoute = route._tag === 'Workout';
      const gated = isWorkoutRoute && authRequired && signedInUser === null;
      const renderWorkoutOrGate = () => {
        if (!gated) {
          return workout(h, dark);
        }
        return sessionChecked ? Pages.signInPage(h, authEvents) : workoutLoading(h);
      };
      const content = AppRoute.match(route, {
        Gallery: () => gallery(h, AppMessage.ClickedReload()),
        GalleryDemo: ({ params }) => gallery(h, AppMessage.ClickedReload(), params.name),
        Home: () =>
          MarketingHome(h, {
            props: { signedInUser, dark, devOpenAllowed: !authRequired },
            onEmit: { ToggleTheme: () => AppMessage.ChangedStudio({ dark: !dark }) },
          }),
        SignIn: () => Pages.signInPage(h, authEvents),
        SignUp: () => Pages.signUpPage(h, authEvents),
        Workout: renderWorkoutOrGate,
        NotFound: () => notFound(h),
      });
      const reports = AsyncResult.match(h.queries.reports, {
        onInitial: () => null,
        onFailure: () => null,
        onSuccess: ({ value }) =>
          value.length > 0
            ? h.div
                .class(
                  'pointer-events-none fixed right-4 bottom-24 left-4 z-50 ml-auto max-w-md wrap-anywhere shadow-raised desktop:bottom-4',
                )
                .style({ marginBottom: 'env(safe-area-inset-bottom)' })
                .children(WebAlert.alert(h, { description: value.join(' '), size: 'sm' }))
            : undefined,
      });
      const demo = Gallery !== null && route._tag === 'GalleryDemo';
      const marketing = route._tag === 'Home';
      const account =
        route._tag === 'SignIn' || route._tag === 'SignUp' || (gated && sessionChecked);
      const standalone = demo || account || marketing;
      const showTheme =
        account ||
        route._tag === 'NotFound' ||
        (Gallery === null && (route._tag === 'Gallery' || route._tag === 'GalleryDemo'));
      const path = AppRoute.printPath(route);
      let skipTarget = '#workspace-content';
      if (marketing) {
        skipTarget = '#marketing-content';
      } else if (standalone) {
        skipTarget = '#main';
      }
      return h.div.class('min-h-dvh bg-bg text-fg').children(
        !demo &&
          h.a
            .attr('href', skipTarget)
            .class(
              'sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-control focus:bg-surface-raised focus:px-3 focus:py-2 focus:text-label focus:text-fg focus:shadow-focus',
            )
            .children('Skip to content'),
        showTheme &&
          h.div
            .class('absolute right-4 top-4')
            .style({ marginTop: 'env(safe-area-inset-top)' })
            .children(studioThemeButton(h, dark, AppMessage.ChangedStudio({ dark: !dark }))),
        h.div
          .id('main')
          .onMount(
            BrowserExit.pendingWrites({
              active: AsyncResult.isSuccess(h.queries.pending) && h.queries.pending.value > 0,
            }),
          )
          .children(
            standalone
              ? content
              : Workspace.workspace(h, {
                  name: appName,
                  destinations: workspaceDestinationsFor(route, path, signedInUser),
                  content: h.div.children(content),
                }),
          ),
        // Keep the page mounted when an account report arrives after the first paint.
        reports,
      );
    },
  })
  .pipe(
    Component.provide(
      Layer.mergeAll(
        PendingCount.layer,
        Reports.layer,
        OpenAuth.layer,
        ReloadPage.layer,
        SessionCmd.SessionCommand.layer,
        SaveStudio.layer,
      ),
    ),
  );
