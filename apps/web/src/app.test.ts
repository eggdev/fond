import { afterEach, expect, test } from 'bun:test';

import * as Access from '@repo/access/contract/access';
import { AppRoute } from '@repo/application/ui/routes';
import * as Fond from '@repo/fond/contract/fond';
import * as PersonalContract from '@repo/fond/contract/personal';
import * as FondApiOrigin from '@repo/fond/ui/api-origin';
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

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
  FondApiOrigin.setApiOrigin('');
});

const mount = (route: typeof AppRoute.Type) => HtmlPlay.make(App, { route });
type AppPlay = Effect.Success<ReturnType<typeof mount>>;

function createLoadedPool(seedShopping = false) {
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
      Fond.shoppingListOf.group(Access.generalSpaceId),
      PersonalContract.mealPlanOf.group(Access.generalSpaceId),
    ],
    meta: {},
    pending: [],
  });
  if (seedShopping) {
    const base = { spaceId: Access.generalSpaceId, quantity: '', note: '', addedBy: 'brendan' };
    pool.run(Fond.addShoppingItem, {
      ...base,
      name: 'Shaved steak',
      quantity: '2 lb',
      aisle: 'meat',
      checked: false,
    });
    pool.run(Fond.addShoppingItem, {
      ...base,
      name: 'Limes',
      quantity: '4',
      aisle: 'produce',
      checked: true,
    });
  }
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
  seedShopping = false,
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
          Client.ClientSync.layer(createLoadedPool(seedShopping)),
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

const linksIn = <N extends Locator.Node>(container: N): N[] =>
  Locator.elements(container).filter((node) => node.tag === 'a');

const primaryTabLink = (href: string) =>
  Locator.make(`primary tab link ${href}`, (root) => {
    const nav = Locator.elements(root).find(
      (node) => node.tag === 'nav' && node.attrs?.['aria-label'] === 'Primary navigation',
    );
    return nav ? linksIn(nav).filter((node) => node.attrs?.['href'] === href) : [];
  });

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
      expect(main.attrs?.['tabindex']).toBe('-1');
      expect(main.attrs?.['class']).toContain('pb-safe-tab');
      expect(main.attrs?.['class']).toContain('desktop:pb-8');

      const tabLinks = linksIn(primaryNav);
      expect(tabLinks.map((node) => node.attrs?.['href'])).toEqual([
        '/today',
        '/pantry',
        '/meals',
        '/train',
      ]);
      expect(tabLinks[0]?.attrs?.['aria-current']).toBe('page');
      expect(
        Locator.elements(primaryNav).filter(
          (node) => node.tag === 'button' && node.attrs?.['aria-label'] === 'Quick actions',
        ),
      ).toHaveLength(1);

      const sidebarNavLinks = linksIn(sidebar).filter(
        (node) => node.attrs?.['aria-label'] !== undefined,
      );
      expect(sidebarNavLinks.map((node) => node.attrs?.['href'])).toEqual([
        '/today',
        '/pantry',
        '/meals',
        '/train',
        '/account',
        ...(import.meta.env['DEV'] ? ['/gallery'] : []),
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
      const hrefs = linksIn(play.root.get(HtmlLocator.role('navigation', { name: 'Account' }))).map(
        (node) => node.attrs?.['href'],
      );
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
      expect(Locator.textOf(accountNav)).toContain('Brendan');
    }),
  );
});

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') {
    return input;
  }
  return input instanceof URL ? input.href : input.url;
}

test('opens Quick Actions, renders modern agent composer & markdown receipts, and routes Open list to Shopping tab', async () => {
  FondApiOrigin.setApiOrigin('https://fond.example.test');
  globalThis.fetch = ((input: RequestInfo | URL) => {
    const url = requestUrl(input);
    if (url.endsWith('/api/fond/agent/chat')) {
      return Promise.resolve(
        Response.json({
          reply: '**Added to your list**\n- **Shaved steak** (`2 lb`)\n1. Ready for tacos tonight',
          executedActions: [
            { kind: 'add_shopping_items', summary: 'Added Shaved steak to shopping list' },
          ],
          model: 'gemini-4-neon',
          runtime: 'neon@local',
        }),
      );
    }
    return Promise.resolve(
      Response.json({ ingredients: [], concepts: [], recipes: [], programs: [] }),
    );
  }) as typeof fetch;

  await runWithShell(
    '/today',
    Option.none(),
    (play) =>
      Effect.gen(function* () {
        expect(play.root.all(HtmlLocator.role('dialog'))).toHaveLength(0);
        yield* play.fire(tabQuickAction, 'click');
        yield* TestHost.settle;

        const menuDialog = play.root.get(HtmlLocator.role('dialog', { name: 'Quick actions' }));
        expect(Locator.textOf(menuDialog)).toContain('Shopping list (1)');

        yield* play.fire(HtmlLocator.role('button', { name: 'Ask Fond Agent' }), 'click');
        yield* TestHost.settle;

        const chatDialog = play.root.get(HtmlLocator.role('dialog', { name: 'Fond Agent' }));
        expect(Locator.textOf(chatDialog)).toContain('What are we cooking or grabbing?');
        const composer = Locator.elements(chatDialog).find((node) => node.tag === 'textarea');
        expect(composer?.attrs?.['aria-label']).toBe('Message Fond Agent');

        yield* play.fire(
          Locator.make('chat composer', (root) =>
            Locator.elements(root).filter((node) => node.tag === 'textarea'),
          ),
          'input',
          { value: 'Add shaved steak for tonight' },
        );
        yield* play.fire(HtmlLocator.role('button', { name: 'Send message' }), 'click');
        yield* TestHost.settle;

        const updatedChat = play.root.get(HtmlLocator.role('dialog', { name: 'Fond Agent' }));
        const chatText = Locator.textOf(updatedChat);
        expect(chatText).toContain('Added to your list');
        expect(chatText).not.toContain('**');
        expect(chatText).not.toContain('neon@local');
        expect(chatText).not.toContain('Gemini 4 Neon');
        expect(Locator.elements(updatedChat).some((node) => node.tag === 'strong')).toBe(true);
        expect(Locator.elements(updatedChat).some((node) => node.tag === 'code')).toBe(true);
        expect(Locator.elements(updatedChat).some((node) => node.attrs?.['role'] === 'list')).toBe(
          true,
        );

        yield* play.fire(HtmlLocator.role('button', { name: 'Open list →' }), 'click');
        yield* TestHost.settle;

        expect(play.root.all(HtmlLocator.role('dialog'))).toHaveLength(0);
        expect(play.root.get(primaryTabLink('/pantry')).attrs?.['aria-current']).toBe('page');
        const mainText = Locator.textOf(play.root.get(byId('main')));
        expect(mainText).toContain('Shopping list (1)');
        expect(mainText).toContain('Meat & Seafood');
        expect(mainText).toContain('Shaved steak');
        expect(mainText).toContain('In cart (1)');
        expect(mainText).toContain('Move 1 to pantry');
      }),
    true,
  );
});

test('switches Pantry between In stock and Shopping list and renders Today logged meals card', async () => {
  await runWithShell('/pantry', Option.none(), (play) =>
    Effect.gen(function* () {
      const mainBefore = Locator.textOf(play.root.get(byId('main')));
      expect(mainBefore).toContain('In stock (0)');
      expect(mainBefore).toContain('Shopping list (0)');

      yield* play.fire(HtmlLocator.role('radio', { name: 'Shopping list (0)' }), 'click');
      yield* TestHost.settle;

      const mainAfter = Locator.textOf(play.root.get(byId('main')));
      expect(mainAfter).toContain('Shopping list is empty');
      expect(mainAfter).toContain(
        "Add items above or ask Fond Agent to build one from this week's meals.",
      );
    }),
  );

  await runWithShell('/today', Option.none(), (play) =>
    Effect.sync(() => {
      const text = Locator.textOf(play.root.get(byId('main')));
      expect(text).toContain("Today's meals");
      expect(text).toContain('0 / 2250 kcal · 0 / 175g P · 0g C · 0g F');
      expect(text).toContain('No meals logged for this day yet');
    }),
  );
});

test('gates /gallery and /notes behind DEV and renders NotFound with an h1 heading', async () => {
  if (import.meta.env['DEV']) {
    return;
  }
  for (const gatedPath of ['/gallery', '/notes', '/does-not-exist']) {
    await runWithShell(gatedPath, Option.none(), (play) =>
      Effect.sync(() => {
        const heading = play.root.get(HtmlLocator.role('heading', { level: 1 }));
        expect(Locator.textOf(heading)).toContain('Page not found');
      }),
    );
  }
});
