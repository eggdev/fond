import { OpenAuth } from '@features/auth/gate';
import * as Pages from '@features/auth/web/pages';
import * as FondMessages from '@features/fond/model/fond-messages';
import * as WebPages from '@features/notes/web/pages';
import { AppRoute } from '@repo/application/ui/routes';
import { appShortcuts } from '@repo/application/ui/shortcuts';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { button } from '@repo/design-system/ui/web/button';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { screen } from '@repo/design-system/ui/web/screen';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import * as AuthTypes from '@repo/identity/types/auth';
import { Reports } from '@repo/sync/ui/reports';
import { Effect, Layer, Option, Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Command, Component, Head, Router, UiSchema } from 'effect/ui';
import { Html, HtmlSubscription } from 'effect/ui/html';

import { LoadSession } from '@/src/load-session';
import * as Navigation from '@/src/navigation';
import * as QuickActions from '@/src/quick-actions';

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

function fondPage<M>(
  h: Html.H<M>,
  onRetry: M,
  section: Navigation.WorkspaceSection,
  onSignIn: M,
  initialPantryTab: FondMessages.PantryTabType | null,
) {
  return FondScreen(h, {
    key: 'fond',
    props: {
      section,
      ...(initialPantryTab === null ? {} : { initialPantryTab }),
    },
    onEmit: { RequestedSignIn: () => onSignIn },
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
  LoadedSession: { user: Schema.Option(AuthTypes.AuthUser) },
  SelectedSection: { section: Navigation.WorkspaceSection },
  RequestedPantryTab: { tab: FondMessages.PantryTabSchema },
  ClickedGallery: {},
  ClickedQuickActions: {},
  ClickedReload: {},
  ClickedSignIn: {},
  ClickedSignUp: {},
});

const skipLink = <M>(h: Html.H<M>) =>
  h.a
    .attr('href', '#main')
    .class(
      'sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-control focus:bg-surface-raised focus:px-3 focus:py-2 focus:text-label focus:text-fg focus:shadow-focus',
    )
    .children('Skip to content');

export const App = Html.component({
  name: 'App',
  queries: { reports: { query: Reports, args: () => ({}) } },
  props: Schema.Struct({ route: AppRoute }),
  model: Schema.Struct({
    route: AppRoute,
    user: Schema.Option(AuthTypes.AuthUser),
    quickActionsOpenSeq: Schema.Number,
    pantryTab: Schema.NullOr(FondMessages.PantryTabSchema),
  }),
  message: AppMessage,
})
  .make({
    init: ($) =>
      $.set({
        route: $.props.route,
        user: Option.none(),
        quickActionsOpenSeq: 0,
        pantryTab: null,
      }).run(LoadSession.make().pipe(Command.map((user) => AppMessage.LoadedSession({ user })))),
    update: {
      ChangedRoute: ($, { route }) => $.evolve({ route }),
      LoadedSession: ($, { user }) => $.evolve({ user }),
      SelectedSection: ($, { section }) =>
        $.evolve({ pantryTab: null }).run(
          Router.push(AppRoute, Navigation.routeForSection(section)).pipe(Command.asNoop),
        ),
      RequestedPantryTab: ($, { tab }) =>
        $.evolve({ pantryTab: tab }).run(
          Router.push(AppRoute, AppRoute.Pantry()).pipe(Command.asNoop),
        ),
      ClickedGallery: ($) => $.run(Router.push(AppRoute, AppRoute.Gallery()).pipe(Command.asNoop)),
      ClickedQuickActions: ($) =>
        $.evolve({ quickActionsOpenSeq: $.model.quickActionsOpenSeq + 1, pantryTab: null }),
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
    head: ({ model }) => [Head.title(Navigation.titleFor(model.route))],
    view: (h, { route, user, quickActionsOpenSeq, pantryTab }) => {
      const onReload = AppMessage.ClickedReload();
      const onSignIn = AppMessage.ClickedSignIn();
      const onOpenQuickActions = AppMessage.ClickedQuickActions();
      const onSelectSection = (section: Navigation.WorkspaceSection) =>
        AppMessage.SelectedSection({ section });

      const content = AppRoute.match(route, {
        Home: () => fondPage(h, onReload, 'today', onSignIn, pantryTab),
        Today: () => fondPage(h, onReload, 'today', onSignIn, pantryTab),
        Pantry: () => fondPage(h, onReload, 'pantry', onSignIn, pantryTab),
        Fond: () => fondPage(h, onReload, 'pantry', onSignIn, pantryTab),
        Meals: () => fondPage(h, onReload, 'meals', onSignIn, pantryTab),
        Train: () => fondPage(h, onReload, 'train', onSignIn, pantryTab),
        Account: () => fondPage(h, onReload, 'account', onSignIn, pantryTab),
        Gallery: () => gallery(h, onReload),
        GalleryDemo: ({ params }) => gallery(h, onReload, params.name),
        Notes: ({ search }) => WebPages.notesPage(h, search.space),
        SignIn: () => Pages.signInPage(h),
        SignUp: () => Pages.signUpPage(h),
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
            ? h.div
                .attr('role', 'alert')
                .class(
                  'fixed right-4 bottom-4 left-4 z-50 ml-auto max-w-md rounded-surface border border-line bg-surface-raised px-4 py-3 text-label text-fg shadow-raised',
                )
                .style({ bottom: 'max(1rem, env(safe-area-inset-bottom))' })
                .children(value.join(' '))
            : undefined,
      });

      if (Navigation.isStandaloneRoute(route)) {
        return h.div
          .class('min-h-dvh bg-bg text-fg')
          .children(
            route._tag !== 'GalleryDemo' && skipLink(h),
            reports,
            h.div.id('main').children(content),
          );
      }

      const navOptions = {
        route,
        user,
        onSelectSection,
        onSelectGallery: AppMessage.ClickedGallery(),
        onOpenQuickActions,
      };

      return h.div.class('flex min-h-dvh bg-bg text-fg').children(
        skipLink(h),
        reports,
        Navigation.webSidebar(h, navOptions),
        h.div
          .class('flex min-w-0 flex-1 flex-col')
          .children(
            Navigation.webHeader(h, navOptions),
            h.div.id('main').class('min-w-0 flex-1 pb-20 desktop:pb-0').children(content),
            Navigation.webTabBar(h, route, onSelectSection, onOpenQuickActions),
          ),
        QuickActions.WebQuickActions(h, {
          key: 'quick-actions',
          props: { openSeq: quickActionsOpenSeq },
          onEmit: {
            RequestedAccount: () => AppMessage.SelectedSection({ section: 'account' }),
            RequestedShoppingList: () => AppMessage.RequestedPantryTab({ tab: 'shopping' }),
            RequestedPantry: () => AppMessage.RequestedPantryTab({ tab: 'stock' }),
            RequestedToday: () => AppMessage.SelectedSection({ section: 'today' }),
          },
        }),
      );
    },
  })
  .pipe(
    Component.provide(
      Layer.mergeAll(Reports.layer, OpenAuth.layer, LoadSession.layer, ReloadPage.layer),
    ),
  );
