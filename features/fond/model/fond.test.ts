import { expect, test } from 'bun:test';

import * as CatalogTypes from '@features/fond/model/catalog-types';
import * as PantryParser from '@features/fond/model/pantry-parser';
import * as PantryState from '@features/fond/model/pantry-state';
import type { HouseholdProfile, PantryItem } from '@repo/fond/contract/fond';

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
});
