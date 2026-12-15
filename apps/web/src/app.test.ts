import { expect, test } from 'bun:test';

import * as Access from '@repo/access/contract/access';
import { AppRoute } from '@repo/application/ui/routes';
import * as Fond from '@repo/fond/contract/fond';
import type { AuthUser } from '@repo/identity/types/auth';
import * as Auth from '@repo/identity/ui/auth';
import * as Define from '@repo/sync/contract/define';
import * as Pool from '@repo/sync/runtime/pool';
import * as Client from '@repo/sync/ui/client';
import * as UiReportLog from '@repo/sync/ui/report-log';
import { Effect, Layer, Option } from 'effect';
import { Router } from 'effect/ui';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { packages } from '@/lib/packages';
import { App } from '@/src/app';

const mount = (route: typeof AppRoute.Type) => HtmlPlay.make(App, { route });
type AppPlay = Effect.Success<ReturnType<typeof mount>>;

function createLoadedPool() {
  const { commands, contracts } = Define.clientOf(packages);
  const pool = Pool.createPool(commands, contracts);
  pool.load({
    lastSyncId: 1,
    tables: {},
    groups: [
      Fond.pantryOf.group(Access.generalSpaceId),
      Fond.profilesOf.group(Access.generalSpaceId),
      Fond.checkinsOf.group(Access.generalSpaceId),
      Fond.mealVotesOf.group(Access.generalSpaceId),
      Fond.mealLogsOf.group(Access.generalSpaceId),
    ],
    meta: {},
    pending: [],
  });
  return pool;
}

function authLayerFor(user: Option.Option<AuthUser>) {
  return Layer.succeed(Auth.AuthClient)({
    getSession: () => Effect.succeed(user),
    signUp: () => Effect.succeed({ ok: false, message: 'Unavailable' }),
    signIn: () => Effect.succeed({ ok: false, message: 'Unavailable' }),
    signOut: () => Effect.void,
    isAppleAvailable: () => Effect.succeed(false),
    signInWithApple: () => Effect.succeed({ ok: false, message: 'Unavailable' }),
    getHouseholdInfo: () => Effect.succeed(Option.none()),
    joinHousehold: () => Effect.succeed({ ok: false, message: 'Unavailable' }),
  });
}

function runWithShell(
  url: string,
  user: Option.Option<AuthUser>,
  body: (play: AppPlay) => Effect.Effect<void, unknown, TestHost.TestHost>,
) {
  return Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const route = yield* Router.currentRoute(AppRoute);
        const play = yield* mount(route);
        yield* TestHost.settle;
        yield* body(play);
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(
          TestHost.layer(),
          Router.memory({ routes: AppRoute, url }),
          Client.ClientSync.layer(createLoadedPool()),
          UiReportLog.ReportLog.layer(UiReportLog.createReportLog()),
          authLayerFor(user),
        ),
      ),
    ),
  );
}

const byId = (id: string) =>
  Locator.make(`#${id}`, (root) =>
    Locator.elements(root).filter((node) => node.attrs?.['id'] === id),
  );

function linksIn<N extends Locator.Node>(container: N): N[] {
  return Locator.elements(container).filter((node) => node.tag === 'a');
}

const primaryTabLink = (href: string) =>
  Locator.make(`primary tab link ${href}`, (root) => {
    const nav = Locator.elements(root).find(
      (node) => node.tag === 'nav' && node.attrs?.['aria-label'] === 'Primary navigation',
    );
    return nav ? linksIn(nav).filter((node) => node.attrs?.['href'] === href) : [];
  });

const plainClick = { button: 0, meta: false, ctrl: false, shift: false, alt: false };

test('renders desktop sidebar, mobile bottom tabBar, main clearance, and switches Fond routes', async () => {
  await runWithShell('/today', Option.none(), (play) =>
    Effect.gen(function* () {
      const sidebar = play.root.get(
        HtmlLocator.role('complementary', { name: 'Workspace navigation' }),
      );
      const primaryNav = play.root.get(
        HtmlLocator.role('navigation', { name: 'Primary navigation' }),
      );

      const main = play.root.get(byId('main'));
      expect(main.attrs?.['class']).toContain('pb-20');
      expect(main.attrs?.['class']).toContain('desktop:pb-0');

      const tabLinks = linksIn(primaryNav);
      expect(tabLinks.map((node) => node.attrs?.['href'])).toEqual([
        '/today',
        '/pantry',
        '/meals',
        '/train',
      ]);
      expect(tabLinks[0]?.attrs?.['aria-current']).toBe('page');
      const tabActionButtons = Locator.elements(primaryNav).filter(
        (node) => node.tag === 'button' && node.attrs?.['aria-label'] === 'Quick actions',
      );
      expect(tabActionButtons).toHaveLength(1);

      const sidebarNavLinks = linksIn(sidebar).filter(
        (node) => node.attrs?.['aria-label'] !== undefined,
      );
      expect(sidebarNavLinks.map((node) => node.attrs?.['href'])).toEqual([
        '/today',
        '/pantry',
        '/meals',
        '/train',
        '/account',
        '/gallery',
      ]);

      yield* play.fire(primaryTabLink('/pantry'), 'click', plainClick);
      yield* TestHost.settle;
      expect(play.root.get(primaryTabLink('/pantry')).attrs?.['aria-current']).toBe('page');
      expect(play.root.get(primaryTabLink('/today')).attrs?.['aria-current']).toBeUndefined();
    }),
  );
});

test('hides sidebar and mobile tabBar on standalone auth routes', async () => {
  await runWithShell('/sign-in', Option.none(), (play) =>
    Effect.sync(() => {
      expect(
        play.root.all(HtmlLocator.role('navigation', { name: 'Primary navigation' })),
      ).toHaveLength(0);
      expect(
        play.root.all(HtmlLocator.role('complementary', { name: 'Workspace navigation' })),
      ).toHaveLength(0);
    }),
  );
});

test('header shows Sign in / Sign up when signed out and account link when signed in', async () => {
  await runWithShell('/pantry', Option.none(), (play) =>
    Effect.sync(() => {
      const accountNav = play.root.get(HtmlLocator.role('navigation', { name: 'Account' }));
      const hrefs = linksIn(accountNav).map((node) => node.attrs?.['href']);
      expect(hrefs).toContain('/sign-in');
      expect(hrefs).toContain('/sign-up');
      expect(hrefs).not.toContain('/account');
    }),
  );

  const signedInUser: AuthUser = {
    id: 'user-1',
    name: 'Brendan',
    email: 'brendan@fond.app',
    organizationId: 'org-1',
  };

  await runWithShell('/pantry', Option.some(signedInUser), (play) =>
    Effect.sync(() => {
      const accountNav = play.root.get(HtmlLocator.role('navigation', { name: 'Account' }));
      const hrefs = linksIn(accountNav).map((node) => node.attrs?.['href']);
      expect(hrefs).toContain('/account');
      expect(hrefs).not.toContain('/sign-in');
      expect(hrefs).not.toContain('/sign-up');
      expect(Locator.textOf(accountNav)).toContain('Brendan');
    }),
  );
});

test('opens Quick Actions from shell trigger, switches modes, and routes Account', async () => {
  const tabQuickAction = Locator.make('tab bar quick actions button', (root) => {
    const nav = Locator.elements(root).find(
      (node) => node.tag === 'nav' && node.attrs?.['aria-label'] === 'Primary navigation',
    );
    return nav
      ? Locator.elements(nav).filter(
          (node) => node.tag === 'button' && node.attrs?.['aria-label'] === 'Quick actions',
        )
      : [];
  });

  await runWithShell('/today', Option.none(), (play) =>
    Effect.gen(function* () {
      expect(play.root.all(HtmlLocator.role('dialog'))).toHaveLength(0);

      yield* play.fire(tabQuickAction, 'click');
      yield* TestHost.settle;

      const menuDialog = play.root.get(HtmlLocator.role('dialog', { name: 'Quick actions' }));
      expect(Locator.textOf(menuDialog)).toContain('Ask Fond Agent');

      yield* play.fire(HtmlLocator.role('button', { name: 'Track meal' }), 'click');
      yield* TestHost.settle;
      const mealDialog = play.root.get(HtmlLocator.role('dialog', { name: 'Track meal' }));
      expect(Locator.textOf(mealDialog)).toContain('Parse with Neon');

      yield* play.fire(HtmlLocator.role('button', { name: 'Back to quick actions' }), 'click');
      yield* TestHost.settle;

      yield* play.fire(HtmlLocator.role('button', { name: 'Add groceries' }), 'click');
      yield* TestHost.settle;
      const groceryDialog = play.root.get(HtmlLocator.role('dialog', { name: 'Add groceries' }));
      expect(Locator.textOf(groceryDialog)).toContain('Scan groceries');

      yield* play.fire(HtmlLocator.role('button', { name: 'Back to quick actions' }), 'click');
      yield* TestHost.settle;

      yield* play.fire(HtmlLocator.role('button', { name: 'Agent chat' }), 'click');
      yield* TestHost.settle;
      const chatDialog = play.root.get(HtmlLocator.role('dialog', { name: 'Fond Agent' }));
      expect(Locator.textOf(chatDialog)).toContain('Try asking Fond Agent');

      yield* play.fire(HtmlLocator.role('button', { name: 'Back to quick actions' }), 'click');
      yield* TestHost.settle;

      yield* play.fire(HtmlLocator.role('button', { name: 'Account' }), 'click');
      yield* TestHost.settle;
      expect(play.root.all(HtmlLocator.role('dialog'))).toHaveLength(0);
      const sidebar = play.root.get(
        HtmlLocator.role('complementary', { name: 'Workspace navigation' }),
      );
      const accountLink = linksIn(sidebar).find((node) => node.attrs?.['href'] === '/account');
      expect(accountLink?.attrs?.['aria-current']).toBe('page');
    }),
  );
});

test('renders Today logged meals card with empty prompt and live macro progress', async () => {
  await runWithShell('/today', Option.none(), (play) =>
    Effect.sync(() => {
      const main = play.root.get(byId('main'));
      const text = Locator.textOf(main);
      expect(text).toContain("Today's meals");
      expect(text).toContain('0 / 2250 kcal · 0 / 175g P · 0g C · 0g F');
      expect(text).toContain('No meals logged yet');
    }),
  );
});
