import { AppRoute } from '@repo/application/ui/routes';
import { appShortcuts } from '@repo/application/ui/shortcuts';
import type { IconOptions } from '@repo/design-system/ui/options';
import { button } from '@repo/design-system/ui/web/button';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import * as WebSidebar from '@repo/design-system/ui/web/sidebar';
import { tabBar } from '@repo/design-system/ui/web/tab-bar';
import type { AuthUser } from '@repo/identity/types/auth';
import { Match, Option, Schema } from 'effect';
import type { Html } from 'effect/ui/html';
import {
  CalendarCheck,
  Dumbbell,
  LayoutGrid,
  Package,
  Plus,
  Sparkles,
  UserCircle,
  UtensilsCrossed,
} from 'lucide';

export const APP_NAME = 'Fond';

export const WorkspaceSection = Schema.Literals(['today', 'pantry', 'meals', 'train', 'account']);
export type WorkspaceSection = typeof WorkspaceSection.Type;

export type WorkspaceDestination = {
  readonly key: WorkspaceSection;
  readonly label: string;
  readonly icon: IconOptions['icon'];
  readonly href: string;
};

export const WORKSPACE_DESTINATIONS: ReadonlyArray<WorkspaceDestination> = [
  { key: 'today', label: 'Today', icon: CalendarCheck, href: AppRoute.Today.href() },
  { key: 'pantry', label: 'Pantry', icon: Package, href: AppRoute.Pantry.href() },
  { key: 'meals', label: 'Meals', icon: UtensilsCrossed, href: AppRoute.Meals.href() },
  { key: 'train', label: 'Train', icon: Dumbbell, href: AppRoute.Train.href() },
  { key: 'account', label: 'Account', icon: UserCircle, href: AppRoute.Account.href() },
];

export const PRIMARY_TAB_DESTINATIONS: ReadonlyArray<WorkspaceDestination> =
  WORKSPACE_DESTINATIONS.filter((dest) => dest.key !== 'account');

export function routeForSection(section: WorkspaceSection): typeof AppRoute.Type {
  return Match.value(section).pipe(
    Match.when('today', () => AppRoute.Today()),
    Match.when('pantry', () => AppRoute.Pantry()),
    Match.when('meals', () => AppRoute.Meals()),
    Match.when('train', () => AppRoute.Train()),
    Match.when('account', () => AppRoute.Account()),
    Match.exhaustive,
  );
}

const sectionValue = (section: WorkspaceSection): WorkspaceSection | null => section;

export function activeSectionFor(route: typeof AppRoute.Type): WorkspaceSection | null {
  return AppRoute.match(route, {
    Home: () => sectionValue('today'),
    Today: () => sectionValue('today'),
    Pantry: () => sectionValue('pantry'),
    Fond: () => sectionValue('pantry'),
    Meals: () => sectionValue('meals'),
    Train: () => sectionValue('train'),
    Account: () => sectionValue('account'),
    Gallery: () => null,
    GalleryDemo: () => null,
    Notes: () => null,
    SignIn: () => null,
    SignUp: () => null,
    NotFound: () => null,
  });
}

export function titleFor(route: typeof AppRoute.Type): string {
  return AppRoute.match(route, {
    Home: () => APP_NAME,
    Today: () => `Today · ${APP_NAME}`,
    Pantry: () => `Pantry · ${APP_NAME}`,
    Fond: () => `Pantry · ${APP_NAME}`,
    Meals: () => `Meals · ${APP_NAME}`,
    Train: () => `Train · ${APP_NAME}`,
    Account: () => `Account · ${APP_NAME}`,
    Gallery: () => (import.meta.env.DEV ? `Gallery · ${APP_NAME}` : `Page not found · ${APP_NAME}`),
    GalleryDemo: ({ params }) =>
      import.meta.env.DEV ? `${params.name} · ${APP_NAME}` : `Page not found · ${APP_NAME}`,
    Notes: () => (import.meta.env.DEV ? `Notes · ${APP_NAME}` : `Page not found · ${APP_NAME}`),
    SignIn: () => `Sign in · ${APP_NAME}`,
    SignUp: () => `Sign up · ${APP_NAME}`,
    NotFound: () => `Page not found · ${APP_NAME}`,
  });
}

export function sectionFor(route: typeof AppRoute.Type): string {
  return AppRoute.match(route, {
    Home: () => 'Today',
    Today: () => 'Today',
    Pantry: () => 'Pantry',
    Fond: () => 'Pantry',
    Meals: () => 'Meals',
    Train: () => 'Train',
    Account: () => 'Account',
    Gallery: () => (import.meta.env.DEV ? 'Design system gallery' : 'Not found'),
    GalleryDemo: ({ params }) => (import.meta.env.DEV ? params.name : 'Not found'),
    Notes: () => (import.meta.env.DEV ? 'Notes' : 'Not found'),
    SignIn: () => 'Sign in',
    SignUp: () => 'Create account',
    NotFound: () => 'Not found',
  });
}

export function isStandaloneRoute(route: typeof AppRoute.Type): boolean {
  return (
    (Boolean(import.meta.env.DEV) && route._tag === 'GalleryDemo') ||
    route._tag === 'SignIn' ||
    route._tag === 'SignUp'
  );
}

function isPlainClick({ button: mouseButton, ctrl, meta, shift, alt }: Html.PointerPayload) {
  return mouseButton === 0 && !ctrl && !meta && !shift && !alt;
}

type ShellNavHandlers<M> = {
  readonly route: typeof AppRoute.Type;
  readonly user: Option.Option<AuthUser>;
  readonly onSelectSection: (section: WorkspaceSection) => M;
  readonly onSelectGallery: M;
  readonly onOpenQuickActions: M;
};

export function webSidebar<M>(h: Html.H<M>, options: ShellNavHandlers<M>) {
  const activeSection = activeSectionFor(options.route);
  const isGallery = options.route._tag === 'Gallery';
  const footerText = Option.match(options.user, {
    onNone: () => `${appShortcuts['auth.signIn'].display} Sign in`,
    onSome: (signedIn) => signedIn.email,
  });

  return h.aside
    .attr('aria-label', 'Workspace navigation')
    .class('hidden desktop:sticky desktop:top-0 desktop:flex desktop:h-dvh desktop:shrink-0')
    .children(
      WebSidebar.sidebar(h).children(
        WebSidebar.sidebarHeader(h).children(
          h.a
            .attr('href', AppRoute.Home.href())
            .class('flex items-center gap-2.5 rounded-control text-fg focus-visible:shadow-focus')
            .on(
              'click',
              (click) => (isPlainClick(click) ? options.onSelectSection('today') : undefined),
              { preventDefault: true },
            )
            .children(
              h.span
                .attr('aria-hidden', 'true')
                .class('inline-block size-2.5 rounded-pill bg-accent'),
              WebSidebar.sidebarTitle(h).children(APP_NAME),
            ),
        ),
        WebSidebar.sidebarContent(h).children(
          WebSidebar.sidebarGroup(h).children(
            WebSidebar.sidebarGroupLabel(h).children('Workspace'),
            ...WORKSPACE_DESTINATIONS.map((dest) =>
              WebSidebar.sidebarItem(h, {
                key: `nav-${dest.key}`,
                icon: dest.icon,
                label: dest.label,
                active: activeSection === dest.key,
                href: dest.href,
                onPress: options.onSelectSection(dest.key),
              }),
            ),
          ),
          Boolean(import.meta.env.DEV) &&
            WebSidebar.sidebarGroup(h, { spaced: true }).children(
              WebSidebar.sidebarGroupLabel(h).children('System'),
              WebSidebar.sidebarItem(h, {
                key: 'nav-gallery',
                icon: LayoutGrid,
                label: 'Gallery',
                active: isGallery,
                href: AppRoute.Gallery.href(),
                onPress: options.onSelectGallery,
              }),
            ),
        ),
        WebSidebar.sidebarFooter(h).children(
          h.span
            .class('block truncate px-2.5 py-1 font-mono text-caption text-fg-muted')
            .children(footerText),
        ),
      ),
    );
}

export function webHeader<M>(h: Html.H<M>, options: ShellNavHandlers<M>) {
  const activeSection = activeSectionFor(options.route);
  const isGallery = options.route._tag === 'Gallery';
  const accountLabel = Option.match(options.user, {
    onNone: () => null,
    onSome: (signedIn) => signedIn.name.trim() || signedIn.email,
  });

  return h.header
    .class('sticky top-0 z-20 border-b border-line bg-bg px-4 desktop:px-6')
    .style({ paddingTop: 'env(safe-area-inset-top)' })
    .children(
      h.div.class('flex h-14 items-center justify-between gap-3').children(
        h.div.class('flex min-w-0 items-center gap-3').children(
          h.a
            .attr('href', AppRoute.Home.href())
            .class(
              'flex shrink-0 items-center gap-2 rounded-control font-sans text-label font-semibold text-fg focus-visible:shadow-focus desktop:hidden',
            )
            .on(
              'click',
              (click) => (isPlainClick(click) ? options.onSelectSection('today') : undefined),
              { preventDefault: true },
            )
            .children(
              h.span
                .attr('aria-hidden', 'true')
                .class('inline-block size-2 rounded-pill bg-accent'),
              APP_NAME,
            ),
          h.span
            .class('hidden truncate text-label font-medium text-fg-muted desktop:inline')
            .children(sectionFor(options.route)),
        ),
        h.nav
          .attr('aria-label', 'Account')
          .class('flex min-w-0 items-center gap-2')
          .children(
            h.div.class('hidden desktop:flex').children(
              button(h, {
                label: 'Quick actions',
                icon: Sparkles,
                variant: 'secondary',
                size: 'sm',
                onPress: options.onOpenQuickActions,
              }),
            ),
            Boolean(import.meta.env.DEV) &&
              !isGallery &&
              button(h, {
                label: 'Gallery',
                variant: 'ghost',
                size: 'sm',
                className: 'desktop:hidden',
                element: h.a
                  .attr('href', AppRoute.Gallery.href())
                  .on(
                    'click',
                    (click) => (isPlainClick(click) ? options.onSelectGallery : undefined),
                    {
                      preventDefault: true,
                    },
                  ),
              }),
            accountLabel === null
              ? [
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
                ]
              : button(h, {
                  accessibleName: accountLabel,
                  variant: activeSection === 'account' ? 'secondary' : 'ghost',
                  size: 'sm',
                  className: 'max-w-36',
                  element: h.a
                    .attrs({
                      href: AppRoute.Account.href(),
                      'aria-current': activeSection === 'account' ? 'page' : undefined,
                    })
                    .on(
                      'click',
                      (click) =>
                        isPlainClick(click) ? options.onSelectSection('account') : undefined,
                      { preventDefault: true },
                    ),
                }).children(
                  uiIcon(h, { icon: UserCircle, size: 16 }),
                  h.span.class('min-w-0 truncate').children(accountLabel),
                ),
          ),
      ),
    );
}

export function webTabBar<M>(
  h: Html.H<M>,
  route: typeof AppRoute.Type,
  onSelectSection: (section: WorkspaceSection) => M,
  onOpenQuickActions: M,
) {
  const activeSection = activeSectionFor(route);

  return h.div.class('fixed inset-x-0 bottom-0 z-30 desktop:hidden').children(
    tabBar(h, {
      label: 'Primary navigation',
      items: PRIMARY_TAB_DESTINATIONS.map((dest) => ({
        key: dest.key,
        label: dest.label,
        icon: dest.icon,
        active: activeSection === dest.key,
        href: dest.href,
        onPress: onSelectSection(dest.key),
      })),
      action: {
        label: 'Quick actions',
        icon: Plus,
        onPress: onOpenQuickActions,
      },
    }),
  );
}
