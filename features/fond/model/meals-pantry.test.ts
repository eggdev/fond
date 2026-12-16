import { afterEach, expect, test } from 'bun:test';

import * as CatalogTypes from '@features/fond/model/catalog-types';
import * as Fond from '@features/fond/model/fond';
import * as Messages from '@features/fond/model/fond-messages';
import * as PantryState from '@features/fond/model/pantry-state';
import * as QuickActionsCommands from '@features/fond/model/quick-actions-commands';
import * as QuickActionsLogic from '@features/fond/model/quick-actions-logic';
import * as QuickActionsTypes from '@features/fond/model/quick-actions-types';
import * as Contract from '@repo/fond/contract/fond';
import * as PersonalContract from '@repo/fond/contract/personal';
import { fondClient } from '@repo/fond/runtime/client';
import * as Auth from '@repo/identity/ui/auth';
import * as Define from '@repo/sync/contract/define';
import * as Pool from '@repo/sync/runtime/pool';
import * as PoolState from '@repo/sync/testing/pool-state';
import * as Client from '@repo/sync/ui/client';
import { Effect, Layer, Option } from 'effect';
import { Component } from 'effect/ui';
import { TestHost } from 'effect/ui/testing';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

const authLayer = Layer.succeed(Auth.AuthClient)({
  getSession: () => Effect.succeed(Option.none()),
  signUp: () => Effect.succeed({ ok: false, message: 'No' }),
  signIn: () => Effect.succeed({ ok: false, message: 'No' }),
  signOut: () => Effect.void,
  isAppleAvailable: () => Effect.succeed(false),
  signInWithApple: () => Effect.succeed({ ok: false, message: 'No' }),
  getHouseholdInfo: () => Effect.succeed(Option.none()),
  joinHousehold: () => Effect.succeed({ ok: false, message: 'No' }),
});

function createPool() {
  const client = Define.clientOf([fondClient]);
  return Pool.createPool(
    client.commands,
    {
      records: client.contracts.flatMap((contract) => contract.records),
      commands: client.contracts.flatMap((contract) => contract.commands),
    },
    { stamps: PoolState.testStamps('2026-12-16T12:00:00.000Z') },
  );
}

const TEST_CATALOG: CatalogTypes.FondCatalogPayload = {
  ...CatalogTypes.FALLBACK_CATALOG,
  recipes: [
    {
      id: 'chicken-rice-bowl',
      name: 'Chicken rice bowl',
      servings: 2,
      minutes: { active: 15, total: 25 },
      meals: ['dinner'],
      cuisine: 'Asian',
      protein: 'chicken',
      keeps_days: 3,
      equipment: ['skillet'],
      ingredients: [
        { item: 'chicken-breast', amount: 400, unit: 'g' },
        { item: 'flour-tortilla', amount: 2, unit: 'each' },
      ],
      steps: ['Cook chicken.', 'Serve warm.'],
    },
  ],
};

test('estimateRecipeMacros computes per-serving kcal, protein, carbs, and fat', () => {
  const ingredientMap = new Map(TEST_CATALOG.ingredients.map((ing) => [ing.id, ing]));
  const recipe = TEST_CATALOG.recipes[0];
  expect(recipe).toBeDefined();
  if (!recipe) {
    return;
  }
  const macros = CatalogTypes.estimateRecipeMacros(recipe, ingredientMap);
  expect(macros.kcal).toBeGreaterThan(0);
  expect(macros.protein).toBeGreaterThan(60);
  expect(macros.carbs).toBeGreaterThan(30);
  expect(macros.fat).toBeGreaterThan(10);
});

test('pantry excludes out items from inStockItems and detects expiring soon lots', () => {
  const baseLot: Contract.PantryItem = {
    id: 'lot-1',
    spaceId: 'general',
    itemId: 'chicken-breast',
    displayName: 'Chicken breast',
    rawInput: '2 lb chicken breast',
    storage: 'fridge',
    amount: 2,
    unit: 'lb',
    level: 'full',
    matchStatus: 'verified',
    suggestedItemId: null,
    suggestedName: null,
    confidence: 0.99,
    addedBy: 'alex',
    useBy: '2026-12-18',
    createdAt: '2026-12-15T12:00:00.000Z',
    updatedAt: '2026-12-15T12:00:00.000Z',
  };
  const state = PantryState.deriveFondViewState({
    pantryItems: [
      baseLot,
      {
        ...baseLot,
        id: 'lot-2',
        itemId: 'ground-turkey',
        displayName: 'Ground turkey',
        level: 'out',
        useBy: '2026-12-17',
      },
    ],
    profiles: [],
    checkins: [],
    mealVotes: [],
    mealLogs: [],
    catalog: TEST_CATALOG,
    selectedProfileId: 'alex',
    zoneFilter: 'all',
    todayDate: '2026-12-16',
    weekOf: '2026-12-14',
  });

  expect(state.confirmedItems).toHaveLength(2);
  expect(state.inStockItems).toHaveLength(1);
  expect(state.lowOrOutItems).toHaveLength(1);
  expect(state.expiringSoonItems).toHaveLength(1);
  expect(state.expiringSoonItems[0]?.id).toBe('lot-1');
  expect(state.visibleItems).toHaveLength(1);
});

test('FondScreen toggles active vote off, edits pantry item clearing useBy, assigns dinner slot, and logs cooked portion', async () => {
  const pool = createPool();
  const baseLotId = pool.ids(Contract.pantryItemRecord)[0];
  expect(baseLotId).toBeUndefined();
  pool.run(Contract.addPantryItem, {
    spaceId: 'general',
    itemId: 'chicken-breast',
    displayName: 'Chicken breast',
    rawInput: 'Chicken breast',
    storage: 'fridge',
    amount: 2,
    unit: 'lb',
    level: 'full',
    matchStatus: 'verified',
    suggestedItemId: null,
    suggestedName: null,
    confidence: 1,
    addedBy: 'alex',
    useBy: '2026-12-18',
  });
  const lotId = pool.ids(Contract.pantryItemRecord)[0] ?? '';

  const FondHarness = Component.define(Fond.fondDefinition)
    .make({ ...Fond.fondLogic, view: (h) => h.el('div') })
    .pipe(Component.provide(Fond.fondLayers));

  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const mounted = yield* TestHost.mount(FondHarness, {
          section: 'meals',
          activeProfileId: 'alex',
        });
        yield* TestHost.settle;

        mounted.send(Messages.FondMessage.CatalogLoaded({ catalog: TEST_CATALOG }));
        yield* TestHost.settle;

        // Cast vote -> clear active vote on second click
        mounted.send(
          Messages.FondMessage.CastMealVote({ recipeId: 'chicken-rice-bowl', vote: 'yes' }),
        );
        yield* TestHost.settle;
        expect(pool.ids(Contract.mealVoteRecord)).toHaveLength(1);

        mounted.send(
          Messages.FondMessage.CastMealVote({ recipeId: 'chicken-rice-bowl', vote: 'yes' }),
        );
        yield* TestHost.settle;
        expect(pool.ids(Contract.mealVoteRecord)).toHaveLength(0);

        // Assign & clear weekly dinner slot
        mounted.send(
          Messages.FondMessage.AssignedMealPlanDay({
            recipeId: 'chicken-rice-bowl',
            dayKey: 'wednesday',
            servings: 2,
          }),
        );
        yield* TestHost.settle;
        const planIds = pool.ids(PersonalContract.mealPlanSlotRecord);
        expect(planIds).toHaveLength(1);
        mounted.send(Messages.FondMessage.ClearedMealPlanDay({ id: planIds[0] ?? '' }));
        yield* TestHost.settle;
        expect(pool.ids(PersonalContract.mealPlanSlotRecord)).toHaveLength(0);

        // Cooked recipe logs a meal with source: 'recipe'
        mounted.send(Messages.FondMessage.LoggedCookedRecipe({ recipeId: 'chicken-rice-bowl' }));
        yield* TestHost.settle;
        const mealIds = pool.ids(Contract.mealLogRecord);
        expect(mealIds).toHaveLength(1);
        expect(pool.get(Contract.mealLogRecord, mealIds[0] ?? '')?.source).toBe('recipe');

        // Edit pantry item and clear useBy to null
        mounted.send(Messages.FondMessage.OpenedPantryEditor({ id: lotId }));
        mounted.send(
          Messages.FondMessage.UpdatedPantryEditorField({ field: 'amount', value: '1.5' }),
        );
        mounted.send(Messages.FondMessage.UpdatedPantryEditorField({ field: 'useBy', value: '' }));
        mounted.send(Messages.FondMessage.SavedPantryEditor());
        yield* TestHost.settle;
        const updatedLot = pool.get(Contract.pantryItemRecord, lotId);
        expect(updatedLot?.amount).toBe(1.5);
        expect(updatedLot?.useBy).toBeNull();
      }),
    ).pipe(
      Effect.provide(Layer.mergeAll(TestHost.layer(), Client.ClientSync.layer(pool), authLayer)),
    ),
  );
});

test('QuickActions supports instant manual entry and receipt shopping reconciliation', async () => {
  const pool = createPool();
  pool.run(Contract.addShoppingItem, {
    spaceId: 'general',
    name: 'Chicken breast',
    quantity: '2 lb',
    aisle: 'meat',
    checked: false,
    note: '',
    addedBy: 'alex',
  });
  const shoppingId = pool.ids(Contract.shoppingListItemRecord)[0] ?? '';

  const Harness = Component.define(QuickActionsLogic.quickActionsDefinition)
    .make({ ...QuickActionsLogic.quickActionsLogic, view: (h) => h.el('div') })
    .pipe(Component.provide(QuickActionsCommands.QuickActionsCommandsLayer));

  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const qa = yield* TestHost.mount(Harness, { activeProfileId: 'alex' });
        yield* TestHost.settle;

        // Instant manual meal entry without network calls
        qa.send(QuickActionsTypes.QuickActionsMessage.OpenedSheet({ mode: 'track-meal' }));
        qa.send(QuickActionsTypes.QuickActionsMessage.UpdatedMealNote({ value: 'Turkey wrap' }));
        qa.send(QuickActionsTypes.QuickActionsMessage.StartedManualMeal());
        qa.send(
          QuickActionsTypes.QuickActionsMessage.EditedParsedMealMacro({
            field: 'kcal',
            value: '480',
          }),
        );
        qa.send(
          QuickActionsTypes.QuickActionsMessage.EditedParsedMealMacro({
            field: 'proteinG',
            value: '42',
          }),
        );
        qa.send(QuickActionsTypes.QuickActionsMessage.SubmittedSaveMeal());
        yield* TestHost.settle;
        const mealIds = pool.ids(Contract.mealLogRecord);
        expect(mealIds).toHaveLength(1);
        expect(pool.get(Contract.mealLogRecord, mealIds[0] ?? '')?.title).toBe('Turkey wrap');

        // Receipt save checks off matching open shopping item
        qa.send(
          QuickActionsTypes.QuickActionsMessage.ReceiptParseFinished({
            ok: true,
            store: 'Whole Foods',
            items: [
              {
                rawInput: '2 lb chicken breast',
                itemId: 'chicken-breast',
                displayName: 'Chicken breast',
                storage: 'fridge',
                amount: 2,
                unit: 'lb',
                matchStatus: 'verified',
                suggestedItemId: null,
                suggestedName: null,
                confidence: 0.99,
                selected: true,
              },
            ],
            savedCount: 0,
            runtime: null,
            error: null,
          }),
        );
        qa.send(QuickActionsTypes.QuickActionsMessage.SubmittedSaveReceipt());
        yield* TestHost.settle;
        expect(pool.get(Contract.shoppingListItemRecord, shoppingId)?.checked).toBe(true);
        expect(qa.model()?.receiptSuccess).toContain('Checked off 1 matching shopping item');
      }),
    ).pipe(
      Effect.provide(Layer.mergeAll(TestHost.layer(), Client.ClientSync.layer(pool), authLayer)),
    ),
  );
});
