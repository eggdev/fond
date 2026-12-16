import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Fond from '@features/fond/model/fond';
import * as TodayClock from '@features/fond/model/today-clock-query';
import { FondScreen } from '@features/fond/native/fond-screen';
import * as Access from '@repo/access/contract/access';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as Contract from '@repo/fond/contract/fond';
import { fondClient } from '@repo/fond/runtime/client';
import type { AuthUser, HouseholdInfo } from '@repo/identity/types/auth';
import * as Auth from '@repo/identity/ui/auth';
import * as Define from '@repo/sync/contract/define';
import * as Pool from '@repo/sync/runtime/pool';
import * as PoolState from '@repo/sync/testing/pool-state';
import * as Client from '@repo/sync/ui/client';
import { Clock, Effect, Layer, Option, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

const field = (label: string): Locator.Locator =>
  Locator.make(`field ${label}`, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

const buttonByLabel = (label: string): Locator.Locator =>
  Locator.make(`button ${label}`, (root) =>
    Locator.elements(root).filter(
      (node) =>
        node.props?.['accessibilityRole'] === 'button' &&
        node.props?.['accessibilityLabel'] === label,
    ),
  );

const radioByLabel = (label: string): Locator.Locator =>
  Locator.make(`radio ${label}`, (root) =>
    Locator.elements(root).filter(
      (node) =>
        node.props?.['accessibilityRole'] === 'radio' &&
        node.props?.['accessibilityLabel'] === label,
    ),
  );

const checkboxByLabel = (label: string): Locator.Locator =>
  Locator.make(`checkbox ${label}`, (root) =>
    Locator.elements(root).filter(
      (node) =>
        node.props?.['accessibilityRole'] === 'checkbox' &&
        node.props?.['accessibilityLabel'] === label,
    ),
  );

const Root = Native.component({
  name: 'FondTest',
  props: Schema.Struct({ section: Schema.optional(Fond.FondSection) }),
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    Theme.NativeThemeProvider(h, {
      view: () => FondScreen(h, h.props.section ? { props: { section: h.props.section } } : {}),
    }),
});

function createFondPool() {
  const client = Define.clientOf([fondClient]);
  return Pool.createPool(
    client.commands,
    {
      records: client.contracts.flatMap((contract) => contract.records),
      commands: client.contracts.flatMap((contract) => contract.commands),
    },
    { stamps: PoolState.testStamps() },
  );
}

test('the native screen appends pantry batches and holds ambiguous matches for review', async () => {
  const pool = createFondPool();
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* Play.make(Root, { section: 'pantry' });
        yield* TestHost.settle;
        expect(
          play.root.all(Locator.text('Add groceries or receipt lines', { exact: true })),
        ).toHaveLength(1);

        const capture = field('Groceries to append');
        yield* play.fire(capture, 'input', { value: 'chicken breast' });
        yield* play.fire(buttonByLabel('Add to pantry'), 'press', {});
        yield* TestHost.settle;
        expect(pool.ids(Contract.pantryItemRecord)).toHaveLength(1);

        // Second batch appends without overwriting the first lot
        yield* play.fire(capture, 'input', { value: 'tortilla chips, popcorn' });
        yield* play.fire(buttonByLabel('Add to pantry'), 'press', {});
        yield* TestHost.settle;
        expect(pool.ids(Contract.pantryItemRecord)).toHaveLength(3);

        const items = pool
          .ids(Contract.pantryItemRecord)
          .map((id) => pool.get(Contract.pantryItemRecord, id))
          .filter((item): item is Contract.PantryItem => item !== undefined);

        const tortilla = items.find((item) => item.rawInput === 'tortilla chips');
        const popcorn = items.find((item) => item.rawInput === 'popcorn');
        expect(tortilla?.matchStatus).toBe('needs-review');
        expect(popcorn?.matchStatus).toBe('needs-review');

        // Confirming "Keep as Tortilla chips" resolves review without mangling to Flour tortilla
        yield* play.fire(buttonByLabel('Keep as Tortilla chips'), 'press', {});
        yield* TestHost.settle;
        const resolved = tortilla ? pool.get(Contract.pantryItemRecord, tortilla.id) : undefined;
        expect(resolved?.matchStatus).toBe('custom');
        expect(resolved?.displayName).toBe('Tortilla chips');
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(
          TestHost.layer(),
          TestDevice.layer('ios'),
          Client.ClientSync.layer(pool),
          Auth.AuthClientNoop,
        ),
      ),
    ),
  );
});

test('the account section displays user and household info, validates invite codes, and signs out', async () => {
  const pool = createFondPool();
  let currentUser: AuthUser | null = {
    id: 'user-1',
    name: 'Brendan',
    email: 'brendan@fond.app',
    organizationId: 'org-1',
  };
  let currentHousehold: HouseholdInfo | null = {
    organizationId: 'org-1',
    inviteCode: 'FOND-42ABCD',
    members: [
      { id: 'user-1', name: 'Brendan', email: 'brendan@fond.app' },
      { id: 'user-2', name: 'Partner', email: 'partner@fond.app' },
    ],
  };

  const mockAuthLayer = Layer.succeed(Auth.AuthClient)({
    getSession: () => Effect.sync(() => Option.fromNullishOr(currentUser)),
    signUp: () => Effect.succeed({ ok: false, message: 'Not configured' }),
    signIn: () => Effect.succeed({ ok: false, message: 'Not configured' }),
    signOut: () =>
      Effect.sync(() => {
        currentUser = null;
        currentHousehold = null;
      }),
    isAppleAvailable: () => Effect.succeed(false),
    signInWithApple: () => Effect.succeed({ ok: false, message: 'Not configured' }),
    getHouseholdInfo: () => Effect.sync(() => Option.fromNullishOr(currentHousehold)),
    joinHousehold: (inviteCode) =>
      Effect.sync(() => {
        if (inviteCode === 'FOND-99NEW1') {
          currentHousehold = {
            organizationId: 'org-2',
            inviteCode: 'FOND-99NEW1',
            members: [{ id: 'user-1', name: 'Brendan', email: 'brendan@fond.app' }],
          };
          return { ok: true as const, organizationId: 'org-2' };
        }
        return {
          ok: false as const,
          message: 'Invite code not found. Check the code and try again.',
        };
      }),
  });

  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* Play.make(Root, { section: 'account' });
        yield* TestHost.settle;

        expect(play.root.all(Locator.text('Signed-in account', { exact: true }))).toHaveLength(1);
        expect(play.root.all(Locator.text('brendan@fond.app', { exact: true }))).toHaveLength(2);
        expect(play.root.all(Locator.text('FOND-42ABCD', { exact: true }))).toHaveLength(1);

        // Invalid invite code displays destructive error
        const inviteInput = field('Invite code');
        yield* play.fire(inviteInput, 'input', { value: 'FOND-BAD000' });
        yield* play.fire(buttonByLabel('Join household'), 'press', {});
        yield* TestHost.settle;
        expect(
          play.root.all(
            Locator.text('Invite code not found. Check the code and try again.', { exact: true }),
          ),
        ).toHaveLength(1);

        // Valid invite code updates household and shows confirmation
        yield* play.fire(inviteInput, 'input', { value: 'fond-99new1' });
        yield* play.fire(buttonByLabel('Join household'), 'press', {});
        yield* TestHost.settle;
        expect(play.root.all(Locator.text('FOND-99NEW1', { exact: true }))).toHaveLength(1);
        expect(play.root.all(Locator.text('Household updated', { exact: true }))).toHaveLength(1);

        // Signing out confirms via alert dialog before clearing the session
        yield* play.fire(buttonByLabel('Sign out'), 'press', {});
        yield* TestHost.settle;
        expect(play.root.all(Locator.text('Sign out?', { exact: true }))).toHaveLength(1);
        const signOutButtons = play.root.all(buttonByLabel('Sign out'));
        expect(signOutButtons.length).toBeGreaterThanOrEqual(2);
        yield* play.fire(
          Locator.make('confirm Sign out', (root) => {
            const buttons = Locator.elements(root).filter(
              (node) =>
                node.props?.['accessibilityRole'] === 'button' &&
                node.props?.['accessibilityLabel'] === 'Sign out',
            );
            const confirmButton = buttons.at(-1);
            return confirmButton ? [confirmButton] : [];
          }),
          'press',
          {},
        );
        yield* TestHost.settle;
        expect(play.root.all(Locator.text('Not signed in', { exact: true }))).toHaveLength(1);
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(
          TestHost.layer(),
          TestDevice.layer('ios'),
          Client.ClientSync.layer(pool),
          mockAuthLayer,
        ),
      ),
    ),
  );
});

test("the today section renders Today's meals empty state, live macro totals, and meal removal", async () => {
  const pool = createFondPool();
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const nowMs = yield* Clock.currentTimeMillis;
        const todayDate = TodayClock.formatLocalYmd(nowMs);
        const play = yield* Play.make(Root, { section: 'today' });
        yield* TestHost.settle;

        expect(play.root.all(Locator.text("Today's meals", { exact: true }))).toHaveLength(1);
        expect(
          play.root.all(
            Locator.text(
              'No meals logged for this day yet. Tap + below to log a photo, paste, or recipe.',
              { exact: true },
            ),
          ),
        ).toHaveLength(1);

        yield* Client.runCommand(Contract.logMeal, {
          spaceId: Access.generalSpaceId,
          profileId: 'member',
          date: todayDate,
          mealSlot: 'lunch',
          title: 'Chicken rice bowl',
          notes: 'Extra greens',
          kcal: 540,
          proteinG: 48,
          carbsG: 52,
          fatG: 14,
          source: 'photo',
        });
        yield* TestHost.settle;

        expect(play.root.all(Locator.text('Chicken rice bowl', { exact: true }))).toHaveLength(1);
        expect(
          play.root.all(
            Locator.text('540 / 2250 kcal · 48 / 175g P · 52g C · 14g F', { exact: true }),
          ),
        ).toHaveLength(1);
        expect(
          play.root.all(Locator.text('540 kcal · 48g P · 52g C · 14g F', { exact: true })),
        ).toHaveLength(1);

        // Repeat logs a second copy cleanly
        yield* play.fire(buttonByLabel('Repeat Chicken rice bowl'), 'press', {});
        yield* TestHost.settle;
        expect(pool.ids(Contract.mealLogRecord)).toHaveLength(2);

        // Remove the second meal and verify Undo restores it
        yield* play.fire(
          Locator.make('first remove Chicken rice bowl', (root) => {
            const button = Locator.elements(root).find(
              (node) =>
                node.props?.['accessibilityRole'] === 'button' &&
                node.props?.['accessibilityLabel'] === 'Remove Chicken rice bowl',
            );
            return button ? [button] : [];
          }),
          'press',
          {},
        );
        yield* TestHost.settle;
        expect(pool.ids(Contract.mealLogRecord)).toHaveLength(1);
        expect(
          play.root.all(Locator.text('Removed "Chicken rice bowl".', { exact: true })),
        ).toHaveLength(1);

        yield* play.fire(buttonByLabel('Undo'), 'press', {});
        yield* TestHost.settle;
        expect(pool.ids(Contract.mealLogRecord)).toHaveLength(2);
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(
          TestHost.layer(),
          TestDevice.layer('ios'),
          Client.ClientSync.layer(pool),
          Auth.AuthClientNoop,
        ),
      ),
    ),
  );
});

test('the pantry shopping list tab adds items, checks them off, and moves checked items to pantry', async () => {
  const pool = createFondPool();
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* Play.make(Root, { section: 'pantry' });
        yield* TestHost.settle;

        yield* play.fire(radioByLabel('Shopping list (0)'), 'press', {});
        yield* TestHost.settle;
        expect(play.root.all(Locator.text('Shopping list is empty', { exact: true }))).toHaveLength(
          1,
        );

        const draft = field('Add to shopping list');
        yield* play.fire(draft, 'input', { value: 'shaved steak, limes' });
        yield* play.fire(buttonByLabel('Add'), 'press', {});
        yield* TestHost.settle;

        expect(pool.ids(Contract.shoppingListItemRecord)).toHaveLength(2);
        expect(play.root.all(Locator.text('Meat & Seafood', { exact: true }))).toHaveLength(1);
        expect(play.root.all(Locator.text('Produce', { exact: true }))).toHaveLength(1);

        yield* play.fire(checkboxByLabel('Shaved steak'), 'press', {});
        yield* TestHost.settle;
        expect(play.root.all(Locator.text('In cart (1)', { exact: true }))).toHaveLength(1);

        yield* play.fire(buttonByLabel('Move 1 to pantry'), 'press', {});
        yield* TestHost.settle;
        expect(pool.ids(Contract.pantryItemRecord)).toHaveLength(1);
        expect(pool.ids(Contract.shoppingListItemRecord)).toHaveLength(1);
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(
          TestHost.layer(),
          TestDevice.layer('ios'),
          Client.ClientSync.layer(pool),
          Auth.AuthClientNoop,
        ),
      ),
    ),
  );
});
