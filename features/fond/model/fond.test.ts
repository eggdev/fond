import { expect, test } from 'bun:test';

import * as CatalogTypes from '@features/fond/model/catalog-types';
import * as Fond from '@features/fond/model/fond';
import * as Messages from '@features/fond/model/fond-messages';
import * as UpdateHelpers from '@features/fond/model/fond-update-helpers';
import * as PantryParser from '@features/fond/model/pantry-parser';
import * as PantryState from '@features/fond/model/pantry-state';
import * as TodayClock from '@features/fond/model/today-clock-query';
import * as Contract from '@repo/fond/contract/fond';
import type { HouseholdProfile, MealLog, PantryItem } from '@repo/fond/contract/fond';
import { fondClient } from '@repo/fond/runtime/client';
import * as Auth from '@repo/identity/ui/auth';
import * as Define from '@repo/sync/contract/define';
import * as Pool from '@repo/sync/runtime/pool';
import * as PoolState from '@repo/sync/testing/pool-state';
import * as Client from '@repo/sync/ui/client';
import { Effect, Layer } from 'effect';
import { Component } from 'effect/ui';
import { TestHost } from 'effect/ui/testing';

test('parsePantryLinesLocal verifies clean matches and flags ambiguous snacks for review', () => {
  const parsed = PantryParser.parsePantryLinesLocal(
    'chicken breast\ntortilla chips, popcorn\nmatcha oat bites',
    CatalogTypes.FALLBACK_CATALOG.ingredients,
    CatalogTypes.FALLBACK_CATALOG.concepts,
  );

  expect(parsed).toHaveLength(4);
  expect(parsed[0]?.matchStatus).toBe('verified');
  expect(parsed[0]?.itemId).toBe('chicken-breast');
  expect(parsed[1]?.matchStatus).toBe('needs-review');
  expect(parsed[1]?.suggestedItemId).toBe('flour-tortilla');
  expect(parsed[2]?.matchStatus).toBe('needs-review');
  expect(parsed[2]?.suggestedItemId).toBe('frozen-corn');
  expect(parsed[3]?.matchStatus).toBe('custom');
  expect(parsed[3]?.displayName).toBe('Matcha oat bites');
});

test('scoreRecipesAgainstPantry ranks ready recipes first and ignores items marked out', () => {
  const recipes: ReadonlyArray<CatalogTypes.FondRecipe> = [
    {
      id: 'chicken-bowl',
      name: 'Chicken Bowl',
      servings: 2,
      minutes: { active: 15, total: 20 },
      meals: ['dinner'],
      cuisine: 'american',
      protein: 'chicken',
      keeps_days: 3,
      equipment: ['skillet'],
      ingredients: [
        { item: 'chicken-breast', amount: 450, unit: 'g' },
        { item: 'flour-tortilla', amount: 4, unit: 'each' },
      ],
      steps: ['Cook chicken and serve.'],
    },
    {
      id: 'turkey-bowl',
      name: 'Turkey Bowl',
      servings: 2,
      minutes: { active: 15, total: 20 },
      meals: ['dinner'],
      cuisine: 'american',
      protein: 'turkey',
      keeps_days: 3,
      equipment: ['skillet'],
      ingredients: [{ item: 'ground-turkey', amount: 454, unit: 'g' }],
      steps: ['Cook turkey.'],
    },
  ];

  const baseLot: Omit<PantryItem, 'id' | 'itemId' | 'displayName' | 'level'> = {
    spaceId: 'general',
    rawInput: 'test',
    storage: 'fridge',
    amount: 450,
    unit: 'g',
    matchStatus: 'verified',
    suggestedItemId: null,
    suggestedName: null,
    confidence: 1,
    addedBy: 'brendan',
    useBy: null,
    createdAt: '2026-12-15T00:00:00Z',
    updatedAt: '2026-12-15T00:00:00Z',
  };

  const stocked: ReadonlyArray<PantryItem> = [
    { ...baseLot, id: 'l1', itemId: 'ground-turkey', displayName: 'Ground turkey', level: 'full' },
    { ...baseLot, id: 'l2', itemId: 'chicken-breast', displayName: 'Chicken breast', level: 'out' },
  ];

  const ranked = CatalogTypes.scoreRecipesAgainstPantry(recipes, stocked);
  expect(ranked[0]?.recipe.id).toBe('turkey-bowl');
  expect(ranked[0]?.readyNow).toBe(true);
  expect(ranked[1]?.recipe.id).toBe('chicken-bowl');
  expect(ranked[1]?.missingCount).toBe(2);
});

test('deriveFondViewState separates review items, counts zones, and flags avoided proteins', () => {
  const profiles: ReadonlyArray<HouseholdProfile> = [
    {
      id: 'brendan',
      spaceId: 'general',
      name: 'Brendan',
      role: 'owner',
      initials: 'B',
      colorSlot: 0,
      phase: 'cut',
      kcalTarget: 2250,
      proteinTarget: 175,
      carbsTarget: 215,
      fatTarget: 70,
      trainingKcalTarget: 2400,
      restKcalTarget: 2100,
      stepsDaily: 8000,
      programId: 'shred-upper-lower-4day',
      avoidList: ['pork'],
      setupComplete: true,
      createdAt: '2026-12-15T00:00:00Z',
      updatedAt: '2026-12-15T00:00:00Z',
    },
  ];

  const baseShop = {
    spaceId: 'general',
    quantity: '',
    note: '',
    addedBy: 'brendan',
    createdAt: '2026-12-15T12:00:00Z',
    updatedAt: '2026-12-15T12:00:00Z',
  };
  const state = PantryState.deriveFondViewState({
    pantryItems: [
      {
        id: '1',
        spaceId: 'general',
        itemId: 'chicken-breast',
        displayName: 'Chicken breast',
        rawInput: 'Chicken breast',
        storage: 'freezer',
        amount: 680,
        unit: 'g',
        level: 'full',
        matchStatus: 'verified',
        suggestedItemId: null,
        suggestedName: null,
        confidence: 1,
        addedBy: 'seed',
        useBy: null,
        createdAt: '2026-12-15T00:00:00Z',
        updatedAt: '2026-12-15T00:00:00Z',
      },
      {
        id: '2',
        spaceId: 'general',
        itemId: 'custom:tortilla-chips',
        displayName: 'Tortilla chips',
        rawInput: 'tortilla chips',
        storage: 'pantry',
        amount: 1,
        unit: 'each',
        level: 'full',
        matchStatus: 'needs-review',
        suggestedItemId: 'flour-tortilla',
        suggestedName: 'Flour tortilla',
        confidence: 0.65,
        addedBy: 'seed',
        useBy: null,
        createdAt: '2026-12-15T00:00:00Z',
        updatedAt: '2026-12-15T00:00:00Z',
      },
    ],
    profiles,
    checkins: [],
    mealVotes: [],
    mealLogs: [
      {
        id: 'meal-1',
        spaceId: 'general',
        profileId: 'brendan',
        date: '2026-12-15',
        mealSlot: 'lunch',
        title: 'Chicken rice bowl',
        notes: '',
        kcal: 640,
        proteinG: 52,
        carbsG: 65,
        fatG: 16,
        source: 'photo',
        createdAt: '2026-12-15T12:00:00Z',
        updatedAt: '2026-12-15T12:00:00Z',
      },
      {
        id: 'meal-2',
        spaceId: 'general',
        profileId: 'brendan',
        date: '2026-12-15',
        mealSlot: 'snack',
        title: 'Greek yogurt bowl',
        notes: '',
        kcal: 260,
        proteinG: 24,
        carbsG: 28,
        fatG: 5,
        source: 'manual',
        createdAt: '2026-12-15T15:00:00Z',
        updatedAt: '2026-12-15T15:00:00Z',
      },
      {
        id: 'meal-other-day',
        spaceId: 'general',
        profileId: 'brendan',
        date: '2026-12-14',
        mealSlot: 'dinner',
        title: 'Yesterday salmon',
        notes: '',
        kcal: 700,
        proteinG: 48,
        carbsG: 40,
        fatG: 32,
        source: 'manual',
        createdAt: '2026-12-14T19:00:00Z',
        updatedAt: '2026-12-14T19:00:00Z',
      },
    ] satisfies ReadonlyArray<MealLog>,
    shoppingItems: [
      { ...baseShop, id: 's1', name: 'Shaved steak', aisle: 'meat', checked: false },
      { ...baseShop, id: 's2', name: 'Limes', aisle: 'produce', checked: false },
      { ...baseShop, id: 's3', name: 'Greek yogurt', aisle: 'dairy', checked: true },
    ],
    catalog: CatalogTypes.FALLBACK_CATALOG,
    selectedProfileId: '',
    zoneFilter: 'all',
    todayDate: '2026-12-15',
    weekOf: '2026-12-14',
  });

  expect(state.needsReviewItems).toHaveLength(1);
  expect(state.confirmedItems).toHaveLength(1);
  expect(state.zoneCounts.freezer).toBe(1);
  expect(state.activeProfileId).toBe('brendan');
  expect(state.isHouseholdEmpty).toBe(false);
  expect(state.todayMeals).toHaveLength(2);
  expect(state.todayMacros).toEqual({ kcal: 900, proteinG: 76, carbsG: 93, fatG: 21 });
  expect(state.uncheckedShoppingCount).toBe(2);
  expect(state.checkedShoppingCount).toBe(1);
  expect(state.openShoppingGroups.map((group) => group.aisle)).toEqual(['produce', 'meat']);
  expect(state.checkedShoppingItems.map((item) => item.name)).toEqual(['Greek yogurt']);
});

test('FondScreen deletes a logged meal via DeletedMealLog mutation', async () => {
  const client = Define.clientOf([fondClient]);
  const pool = Pool.createPool(
    client.commands,
    {
      records: client.contracts.flatMap((contract) => contract.records),
      commands: client.contracts.flatMap((contract) => contract.commands),
    },
    { stamps: PoolState.testStamps() },
  );
  pool.run(Contract.logMeal, {
    spaceId: 'general',
    profileId: 'brendan',
    date: '2026-12-15',
    mealSlot: 'lunch',
    title: 'Steak bowl',
    notes: '',
    kcal: 720,
    proteinG: 56,
    carbsG: 54,
    fatG: 28,
    source: 'photo',
  });
  const [mealId] = pool.ids(Contract.mealLogRecord);
  expect(mealId).toBeDefined();

  const FondHarness = Component.define(Fond.fondDefinition)
    .make({
      ...Fond.fondLogic,
      view: (h, model) =>
        h.el('div').children(String(Fond.fondContent(model, h.queries).state.todayMeals.length)),
    })
    .pipe(Component.provide(Fond.fondLayers));

  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const mounted = yield* TestHost.mount(FondHarness, { section: 'today' });
        yield* TestHost.settle;
        expect(pool.ids(Contract.mealLogRecord)).toHaveLength(1);

        mounted.send(Messages.FondMessage.DeletedMealLog({ id: mealId ?? '' }));
        yield* TestHost.settle;
        expect(pool.ids(Contract.mealLogRecord)).toHaveLength(0);
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(TestHost.layer(), Client.ClientSync.layer(pool), Auth.AuthClientNoop),
      ),
    ),
  );
});

test('local calendar helpers compute local YYYY-MM-DD and Monday week key', () => {
  const wednesdayLate = new Date(2026, 11, 16, 23, 30, 0).getTime();
  expect(TodayClock.formatLocalYmd(wednesdayLate)).toBe('2026-12-16');
  expect(TodayClock.localWeekMondayYmd(wednesdayLate)).toBe('2026-12-14');

  const sunday = new Date(2026, 11, 20, 12, 0, 0).getTime();
  expect(TodayClock.formatLocalYmd(sunday)).toBe('2026-12-20');
  expect(TodayClock.localWeekMondayYmd(sunday)).toBe('2026-12-14');
});

test('resolveActiveProfileId picks signed-in member or first profile without hardcoding brendan', () => {
  const baseProfile = {
    spaceId: 'general',
    role: 'member' as const,
    colorSlot: 0,
    phase: 'cut' as const,
    kcalTarget: 2000,
    proteinTarget: 150,
    carbsTarget: 200,
    fatTarget: 65,
    trainingKcalTarget: 2100,
    restKcalTarget: 1900,
    stepsDaily: 8000,
    programId: 'shred-upper-lower-4day',
    avoidList: [],
    setupComplete: true,
    createdAt: '2026-12-15T00:00:00Z',
    updatedAt: '2026-12-15T00:00:00Z',
  };
  const profiles: ReadonlyArray<HouseholdProfile> = [
    { ...baseProfile, id: 'maya', name: 'Maya', initials: 'MA' },
    { ...baseProfile, id: 'alex', name: 'Alex', initials: 'AL' },
  ];

  expect(PantryState.resolveActiveProfileId('', profiles)).toBe('maya');
  expect(PantryState.resolveActiveProfileId('', profiles, 'Alex')).toBe('alex');
  expect(PantryState.resolveActiveProfileId('alex', profiles, 'Maya')).toBe('alex');
});

test('FondScreen validates biometrics, supports clearing saved weight/steps, and emits SelectedProfile', async () => {
  const client = Define.clientOf([fondClient]);
  const pool = Pool.createPool(
    client.commands,
    {
      records: client.contracts.flatMap((contract) => contract.records),
      commands: client.contracts.flatMap((contract) => contract.commands),
    },
    { stamps: PoolState.testStamps() },
  );
  pool.run(Contract.upsertProfile, {
    id: 'maya',
    spaceId: 'general',
    name: 'Maya',
    role: 'member',
    initials: 'MA',
    colorSlot: 0,
    phase: 'cut',
    kcalTarget: 2000,
    proteinTarget: 150,
    carbsTarget: 200,
    fatTarget: 65,
    trainingKcalTarget: 2150,
    restKcalTarget: 1850,
    stepsDaily: 8500,
    programId: 'shred-upper-lower-4day',
    avoidList: [],
    setupComplete: true,
  });

  const FondHarness = Component.define(Fond.fondDefinition)
    .make({
      ...Fond.fondLogic,
      view: (h, model) =>
        h.el('div').children(`${model.activeProfileId}:${model.biometricsError ?? ''}`),
    })
    .pipe(Component.provide(Fond.fondLayers));

  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const mounted = yield* TestHost.mount(FondHarness, {
          section: 'today',
          activeProfileId: 'maya',
        });
        yield* TestHost.settle;
        expect(mounted.model()?.activeProfileId).toBe('maya');
        expect(mounted.model()?.weightDraft).toBeNull();
        expect(UpdateHelpers.formatBiometricsDraft(null, 184.2)).toBe('184.2');
        expect(UpdateHelpers.formatBiometricsDraft('', 184.2)).toBe('');

        mounted.send(Messages.FondMessage.UpdatedWeightDraft({ value: '-10' }));
        mounted.send(Messages.FondMessage.SavedCheckinForm());
        yield* TestHost.settle;
        expect(mounted.model()?.biometricsError).toContain('weight');
        expect(mounted.model()?.biometricsSaved).toBeNull();
        expect(pool.ids(Contract.dailyCheckinRecord)).toHaveLength(0);

        mounted.send(Messages.FondMessage.UpdatedWeightDraft({ value: '182.5' }));
        mounted.send(Messages.FondMessage.UpdatedStepsDraft({ value: '9400' }));
        mounted.send(Messages.FondMessage.SavedCheckinForm());
        yield* TestHost.settle;
        expect(mounted.model()?.biometricsError).toBeNull();
        expect(mounted.model()?.biometricsSaved).toBe('Check-in saved.');
        expect(mounted.model()?.weightDraft).toBeNull();
        expect(mounted.model()?.stepsDraft).toBeNull();

        const [checkinId] = pool.ids(Contract.dailyCheckinRecord);
        expect(pool.get(Contract.dailyCheckinRecord, checkinId ?? '')?.weightLb).toBe(182.5);
        expect(pool.get(Contract.dailyCheckinRecord, checkinId ?? '')?.steps).toBe(9400);

        // Explicitly clearing weightDraft saves null while leaving untouched steps intact.
        mounted.send(Messages.FondMessage.UpdatedWeightDraft({ value: '' }));
        mounted.send(Messages.FondMessage.SavedCheckinForm());
        yield* TestHost.settle;
        expect(pool.get(Contract.dailyCheckinRecord, checkinId ?? '')?.weightLb).toBeNull();
        expect(pool.get(Contract.dailyCheckinRecord, checkinId ?? '')?.steps).toBe(9400);
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(TestHost.layer(), Client.ClientSync.layer(pool), Auth.AuthClientNoop),
      ),
    ),
  );
});
