import { OpenAuth } from '@features/auth/gate';
import * as Pages from '@features/auth/web/pages';
import { OpenFond } from '@features/fond/gate';
import * as WebPages from '@features/notes/web/pages';
import { AppRoute } from '@repo/application/ui/routes';
import { appShortcuts } from '@repo/application/ui/shortcuts';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { button } from '@repo/design-system/ui/web/button';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { screen } from '@repo/design-system/ui/web/screen';
import * as WebSidebar from '@repo/design-system/ui/web/sidebar';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import { Reports } from '@repo/sync/ui/reports';
import { Effect, Layer, Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Command, Component, Head, Router, UiSchema } from 'effect/ui';
import { Html, HtmlSubscription } from 'effect/ui/html';
import { Columns2, LayoutGrid, UtensilsCrossed } from 'lucide';

const FondScreen = Component.lazy('FondScreen', async () => {
  const feature = await import('@features/fond/web/fond-screen');
  return feature.FondScreen;
});
/** The Fond screen in its own shape while its code loads: heading, pantry summary and main workspace cards. */
const fondLoading = <M>(h: Html.H<M>) =>
  screen(h)
    .class('@container')
    .children(
      h.div
        .attr('role', 'status')
        .class('flex flex-col gap-4')
        .children(
          h.span.class('sr-only').children('Loading Fond…'),
          skeleton(h, { height: 10, width: 48 }),
          skeleton(h, { height: 20, className: 'w-full' }),
          skeleton(h, { height: 40, className: 'w-full' }),
        ),
    );

function fondPage<M>(h: Html.H<M>, onRetry: M) {
  return FondScreen(h, {
    fallback: (result) =>
      AsyncResult.isFailure(result)
        ? screen(h).children(
            WebAlert.alert(h, {
              variant: 'destructive',
              title: 'Could not load Fond',
              className: 'max-w-md',
            }),
            button(h, { label: 'Retry', variant: 'secondary', size: 'sm', onPress: onRetry }),
          )
        : fondLoading(h),
  });
}
const Gallery = Component.lazy('ComponentGallery', async () => {
  const { Gallery: loaded } = await import('@/src/gallery');
  return loaded;
});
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
        .class('grid grid-cols-1 gap-4 pt-4 @2xl:grid-cols-2 @5xl:grid-cols-3')
        .children(
          [0, 1, 2, 3, 4, 5].map((index) => skeleton(h, { height: 40 }).key(String(index))),
        ),
    );

function gallery<M>(h: Html.H<M>, onRetry: M, name?: string) {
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

const appName = 'Fond';

function titleFor(route: typeof AppRoute.Type): string {
  return AppRoute.match(route, {
    Gallery: () => `Gallery · ${appName}`,
    GalleryDemo: ({ params }) => `${params.name} · ${appName}`,
    Home: () => appName,
    Notes: () => `Notes · ${appName}`,
    SignIn: () => `Sign in · ${appName}`,
    SignUp: () => `Sign up · ${appName}`,
    Fond: () => appName,
    NotFound: () => `Page not found · ${appName}`,
  });
}

function sectionFor(route: typeof AppRoute.Type): string {
  return AppRoute.match(route, {
    Gallery: () => 'Design system gallery',
    GalleryDemo: ({ params }) => params.name,
    Home: () => 'Fond',
    Notes: () => 'Notes',
    SignIn: () => 'Sign in',
    SignUp: () => 'Create account',
    Fond: () => 'Fond',
    NotFound: () => 'Not found',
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
  ClickedFond: {},
  ClickedGallery: {},
  ClickedPantryProposal: {},
  ClickedReload: {},
  ClickedSignIn: {},
  ClickedSignUp: {},
});
export const App = Html.component({
  name: 'App',
  queries: { reports: { query: Reports, args: () => ({}) } },
  props: Schema.Struct({ route: AppRoute }),
  model: Schema.Struct({ route: AppRoute }),
  message: AppMessage,
})
  .make({
    init: ($) => ({ route: $.props.route }),
    update: {
      ChangedRoute: ($, { route }) => $.evolve({ route }),
      ClickedFond: ($) => $.run(OpenFond.make()),
      ClickedGallery: ($) => $.run(Router.push(AppRoute, AppRoute.Gallery()).pipe(Command.asNoop)),
      ClickedPantryProposal: ($) =>
        $.run(
          Router.push(AppRoute, AppRoute.GalleryDemo({ params: { name: 'proposal-pantry' } })).pipe(
            Command.asNoop,
          ),
        ),
      ClickedReload: ($) => $.run(ReloadPage.make()),
      ClickedSignIn: ($) => $.run(OpenAuth.make({ mode: 'sign-in' })),
      ClickedSignUp: ($) => $.run(OpenAuth.make({ mode: 'sign-up' })),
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
    view: (h, { route }) => {
      const content = AppRoute.match(route, {
        Gallery: () => gallery(h, AppMessage.ClickedReload()),
        GalleryDemo: ({ params }) => gallery(h, AppMessage.ClickedReload(), params.name),
        Home: () => fondPage(h, AppMessage.ClickedReload()),
        Notes: ({ search }) => WebPages.notesPage(h, search.space),
        SignIn: () => Pages.signInPage(h),
        SignUp: () => Pages.signUpPage(h),
        Fond: () => fondPage(h, AppMessage.ClickedReload()),
        NotFound: () =>
          screen(h).children(
            emptyState(h, {
              title: 'Page not found',
              description: 'The link may be outdated or the route does not exist.',
              action: button(h, {
                label: 'Go home',
                variant: 'primary',
                size: 'sm',
                element: h.a.attr('href', AppRoute.Home.href()),
              }),
            }),
          ),
      });
      const reports = AsyncResult.match(h.queries.reports, {
        onInitial: () => null,
        onFailure: () => null,
        onSuccess: ({ value }) =>
          value.length > 0
            ? h.p
                .attr('role', 'alert')
                .class(
                  'fixed right-4 bottom-4 left-4 z-50 ml-auto max-w-md rounded-surface border border-line bg-surface-raised px-4 py-3 text-label text-fg shadow-raised',
                )
                .style({ bottom: 'max(1rem, env(safe-area-inset-bottom))' })
                .children(value.join(' '))
            : undefined,
      });
      if (route._tag === 'GalleryDemo' || route._tag === 'SignIn' || route._tag === 'SignUp') {
        return h.div
          .class('min-h-dvh bg-bg text-fg')
          .children(
            route._tag !== 'GalleryDemo' &&
              h.a
                .attr('href', '#main')
                .class(
                  'sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-control focus:bg-surface-raised focus:px-3 focus:py-2 focus:text-label focus:text-fg focus:shadow-focus',
                )
                .children('Skip to content'),
            reports,
            h.div.id('main').children(content),
          );
      }
      const isFond = route._tag === 'Home' || route._tag === 'Fond';
      const isGallery = route._tag === 'Gallery';
      return h.div.class('flex min-h-dvh bg-bg text-fg').children(
        h.a
          .attr('href', '#main')
          .class(
            'sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-control focus:bg-surface-raised focus:px-3 focus:py-2 focus:text-label focus:text-fg focus:shadow-focus',
          )
          .children('Skip to content'),
        reports,
        h.aside
          .attr('aria-label', 'Workspace navigation')
          .class('hidden desktop:sticky desktop:top-0 desktop:flex desktop:h-dvh desktop:shrink-0')
          .children(
            WebSidebar.sidebar(h).children(
              WebSidebar.sidebarHeader(h).children(
                h.a
                  .attr('href', '/')
                  .class(
                    'flex items-center gap-2.5 rounded-control text-fg focus-visible:shadow-focus',
                  )
                  .children(
                    h.span
                      .attr('aria-hidden', 'true')
                      .class('inline-block size-2.5 rounded-pill bg-accent'),
                    WebSidebar.sidebarTitle(h).children(appName),
                  ),
              ),
              WebSidebar.sidebarContent(h).children(
                WebSidebar.sidebarGroup(h).children(
                  WebSidebar.sidebarGroupLabel(h).children('Workspace'),
                  WebSidebar.sidebarItem(h, {
                    key: 'nav-fond',
                    icon: UtensilsCrossed,
                    label: 'Fond',
                    active: isFond,
                    href: AppRoute.Fond.href(),
                    onPress: AppMessage.ClickedFond(),
                  }),
                ),
                WebSidebar.sidebarGroup(h, { spaced: true }).children(
                  WebSidebar.sidebarGroupLabel(h).children('System'),
                  WebSidebar.sidebarItem(h, {
                    key: 'nav-gallery',
                    icon: LayoutGrid,
                    label: 'Gallery',
                    active: isGallery,
                    href: AppRoute.Gallery.href(),
                    onPress: AppMessage.ClickedGallery(),
                  }),
                  import.meta.env.DEV &&
                    WebSidebar.sidebarItem(h, {
                      key: 'nav-pantry-proposal',
                      icon: Columns2,
                      label: 'Pantry proposal',
                      href: '/gallery/proposal-pantry',
                      onPress: AppMessage.ClickedPantryProposal(),
                    }),
                ),
              ),
              WebSidebar.sidebarFooter(h).children(
                h.p
                  .class('px-2.5 py-1 font-mono text-caption text-fg-muted')
                  .children(`${appShortcuts['auth.signIn'].display} Sign in`),
              ),
            ),
          ),
        h.div.class('flex min-w-0 flex-1 flex-col').children(
          h.header
            .class(
              'sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-line bg-bg px-4 desktop:px-6',
            )
            .children(
              h.div
                .class('flex min-w-0 items-center gap-3')
                .children(
                  h.a
                    .attr('href', '/')
                    .class(
                      'flex items-center gap-2 rounded-control font-sans text-label font-semibold text-fg focus-visible:shadow-focus desktop:hidden',
                    )
                    .children(
                      h.span
                        .attr('aria-hidden', 'true')
                        .class('inline-block size-2 rounded-pill bg-accent'),
                      appName,
                    ),
                  h.span
                    .class('hidden truncate text-label font-medium text-fg-muted desktop:inline')
                    .children(sectionFor(route)),
                ),
              h.nav
                .attr('aria-label', 'Account')
                .class('flex items-center gap-2')
                .children(
                  !isGallery &&
                    button(h, {
                      label: 'Gallery',
                      variant: 'ghost',
                      size: 'sm',
                      className: 'desktop:hidden',
                      element: h.a.attr('href', AppRoute.Gallery.href()),
                    }),
                  button(h, {
                    label: 'Sign in',
                    variant: 'ghost',
                    size: 'sm',
                    shortcut: appShortcuts['auth.signIn'].display,
                    element: h.a.attr('href', AppRoute.SignIn.href()),
                  }),
                  button(h, {
                    label: 'Sign up',
                    variant: 'secondary',
                    size: 'sm',
                    shortcut: appShortcuts['auth.signUp'].display,
                    element: h.a.attr('href', AppRoute.SignUp.href()),
                  }),
                ),
            ),
          h.div.id('main').class('min-w-0 flex-1').children(content),
        ),
      );
    },
  })
  .pipe(
    Component.provide(
      Layer.mergeAll(Reports.layer, OpenAuth.layer, OpenFond.layer, ReloadPage.layer),
    ),
  );
