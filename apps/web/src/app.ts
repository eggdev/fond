import { OpenAuth } from '@features/auth/gate';
import * as Pages from '@features/auth/web/pages';
import * as FondMessages from '@features/fond/model/fond-messages';
import { AppRoute } from '@repo/application/ui/routes';
import { appShortcuts } from '@repo/application/ui/shortcuts';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { button } from '@repo/design-system/ui/web/button';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import { iconButton } from '@repo/design-system/ui/web/icon-button';
import { screen } from '@repo/design-system/ui/web/screen';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import * as AuthTypes from '@repo/identity/types/auth';
import { Reports } from '@repo/sync/ui/reports';
import { Effect, Layer, Option, Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Command, Component, Head, Router, UiSchema } from 'effect/ui';
import { Html, HtmlSubscription } from 'effect/ui/html';
import { X } from 'lucide';

import { LoadSession } from '@/src/load-session';
import * as Navigation from '@/src/navigation';

const WebQuickActions = Component.lazy('WebQuickActions', async () => {
  const loaded = await import('@/src/quick-actions');
  return loaded.WebQuickActions;
});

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
  options: {
    readonly onRetry: M;
    readonly section: Navigation.WorkspaceSection;
    readonly onSignIn: M;
    readonly onSelectProfile: (profileId: string) => M;
    readonly onSelectSection: (section: Navigation.WorkspaceSection) => M;
    readonly initialPantryTab: FondMessages.PantryTabType | null;
    readonly activeProfileId: string | null;
  },
) {
  return FondScreen(h, {
    key: 'fond',
    props: {
      section: options.section,
      ...(options.initialPantryTab === null ? {} : { initialPantryTab: options.initialPantryTab }),
      ...(options.activeProfileId === null ? {} : { activeProfileId: options.activeProfileId }),
    },
    onEmit: {
      RequestedSignIn: () => options.onSignIn,
      SelectedProfile: ({ profileId }) => options.onSelectProfile(profileId),
      RequestedSection: ({ section }) => options.onSelectSection(section),
    },
    fallback: (result) =>
      AsyncResult.isFailure(result)
        ? screen(h).children(
            WebAlert.alert(h, {
              variant: 'destructive',
              title: 'Could not load Fond',
              className: 'max-w-md',
            }),
            button(h, {
              label: 'Retry',
              variant: 'secondary',
              size: 'sm',
              onPress: options.onRetry,
            }),
          )
        : fondLoading(h),
  });
}

const Gallery = import.meta.env.DEV
  ? Component.lazy('ComponentGallery', async () => {
      const { Gallery: loaded } = await import('@/src/gallery');
      return loaded;
    })
  : null;

const NotesScreen = import.meta.env.DEV
  ? Component.lazy('NotesScreen', async () => {
      const feature = await import('@features/notes/web/notes-screen');
      return feature.NotesScreen;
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

const notFoundPage = <M>(h: Html.H<M>) =>
  screen(h).children(
    emptyState(h, {
      headingLevel: 1,
      title: 'Page not found',
      description: 'The link may be outdated or the route does not exist.',
      action: button(h, {
        label: 'Go home',
        variant: 'primary',
        size: 'sm',
        element: h.a.attr('href', AppRoute.Home.href()),
      }),
    }),
  );

function gallery<M>(h: Html.H<M>, onRetry: M, name?: string) {
  if (Gallery === null) {
    return notFoundPage(h);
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

function devNotesPage<M>(h: Html.H<M>, space: string | undefined) {
  if (NotesScreen === null) {
    return notFoundPage(h);
  }
  const spaceId = space?.trim() || 'general';
  return NotesScreen(h, {
    key: spaceId,
    props: { spaceId },
    fallback: (result) =>
      AsyncResult.isFailure(result)
        ? screen(h).children(
            WebAlert.alert(h, {
              variant: 'destructive',
              title: 'Could not load notes',
              description: 'Reload the app to try again.',
            }),
          )
        : fondLoading(h),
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
  SelectedProfile: { profileId: Schema.String },
  RequestedPantryTab: { tab: FondMessages.PantryTabSchema },
  DismissedReports: { key: Schema.String },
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
    activeProfileId: Schema.NullOr(Schema.String),
    dismissedReportsKey: Schema.NullOr(Schema.String),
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
        activeProfileId: null,
        dismissedReportsKey: null,
      }).run(LoadSession.make().pipe(Command.map((user) => AppMessage.LoadedSession({ user })))),
    update: {
      ChangedRoute: ($, { route }) => $.evolve({ route }),
      LoadedSession: ($, { user }) => $.evolve({ user }),
      SelectedSection: ($, { section }) =>
        $.evolve({ pantryTab: null }).run(
          Router.push(AppRoute, Navigation.routeForSection(section)).pipe(Command.asNoop),
        ),
      SelectedProfile: ($, { profileId }) => $.evolve({ activeProfileId: profileId }),
      RequestedPantryTab: ($, { tab }) =>
        $.evolve({ pantryTab: tab }).run(
          Router.push(AppRoute, AppRoute.Pantry()).pipe(Command.asNoop),
        ),
      DismissedReports: ($, { key }) => $.evolve({ dismissedReportsKey: key }),
      ClickedGallery: ($) =>
        import.meta.env.DEV
          ? $.run(Router.push(AppRoute, AppRoute.Gallery()).pipe(Command.asNoop))
          : $.model,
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
    view: (
      h,
      { route, user, quickActionsOpenSeq, pantryTab, activeProfileId, dismissedReportsKey },
    ) => {
      const onReload = AppMessage.ClickedReload();
      const onSignIn = AppMessage.ClickedSignIn();
      const onOpenQuickActions = AppMessage.ClickedQuickActions();
      const onSelectSection = (section: Navigation.WorkspaceSection) =>
        AppMessage.SelectedSection({ section });
      const onSelectProfile = (profileId: string) => AppMessage.SelectedProfile({ profileId });
      const sectionPage = (section: Navigation.WorkspaceSection) =>
        fondPage(h, {
          onRetry: onReload,
          section,
          onSignIn,
          onSelectProfile,
          onSelectSection,
          initialPantryTab: pantryTab,
          activeProfileId,
        });

      const content = AppRoute.match(route, {
        Home: () => sectionPage('today'),
        Today: () => sectionPage('today'),
        Pantry: () => sectionPage('pantry'),
        Fond: () => sectionPage('pantry'),
        Meals: () => sectionPage('meals'),
        Train: () => sectionPage('train'),
        Account: () => sectionPage('account'),
        Gallery: () => (import.meta.env.DEV ? gallery(h, onReload) : notFoundPage(h)),
        GalleryDemo: ({ params }) =>
          import.meta.env.DEV ? gallery(h, onReload, params.name) : notFoundPage(h),
        Notes: ({ search }) =>
          import.meta.env.DEV ? devNotesPage(h, search.space) : notFoundPage(h),
        SignIn: () => Pages.signInPage(h),
        SignUp: () => Pages.signUpPage(h),
        NotFound: () => notFoundPage(h),
      });

      const reports = AsyncResult.match(h.queries.reports, {
        onInitial: () => null,
        onFailure: () => null,
        onSuccess: ({ value }) => {
          if (value.length === 0) {
            return null;
          }
          const reportKey = value.join('\n');
          if (dismissedReportsKey === reportKey) {
            return null;
          }
          return h.div
            .attr('role', 'alert')
            .class(
              'fixed right-4 bottom-safe-tab left-4 z-50 ml-auto flex max-w-md items-start justify-between gap-2 rounded-surface border border-line bg-surface-raised px-4 py-3 text-label text-fg shadow-raised desktop:bottom-4',
            )
            .children(
              h.span.class('min-w-0 flex-1').children(value.join(' ')),
              iconButton(h, {
                variant: 'ghost',
                size: 'sm',
                ariaLabel: 'Dismiss alert',
                onPress: AppMessage.DismissedReports({ key: reportKey }),
              }).children(uiIcon(h, { icon: X, size: 16 })),
            );
        },
      });

      if (Navigation.isStandaloneRoute(route)) {
        return h.div
          .class('min-h-dvh bg-bg text-fg')
          .children(
            route._tag !== 'GalleryDemo' && skipLink(h),
            reports,
            h.div.id('main').attr('tabindex', '-1').children(content),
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
            h.div
              .id('main')
              .attr('tabindex', '-1')
              .class('min-w-0 flex-1 pb-safe-tab desktop:pb-8')
              .children(content),
            Navigation.webTabBar(h, route, onSelectSection, onOpenQuickActions),
          ),
        quickActionsOpenSeq > 0 &&
          WebQuickActions(h, {
            key: 'quick-actions',
            props: {
              openSeq: quickActionsOpenSeq,
              ...(activeProfileId === null ? {} : { activeProfileId }),
            },
            onEmit: {
              RequestedAccount: () => AppMessage.SelectedSection({ section: 'account' }),
              RequestedShoppingList: () => AppMessage.RequestedPantryTab({ tab: 'shopping' }),
              RequestedPantry: () => AppMessage.RequestedPantryTab({ tab: 'stock' }),
              RequestedToday: () => AppMessage.SelectedSection({ section: 'today' }),
            },
            fallback: () => h.div.attr('hidden', ''),
          }),
      );
    },
  })
  .pipe(
    Component.provide(
      Layer.mergeAll(Reports.layer, OpenAuth.layer, LoadSession.layer, ReloadPage.layer),
    ),
  );
