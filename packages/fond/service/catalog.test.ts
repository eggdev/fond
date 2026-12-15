import { describe, expect, test } from 'bun:test';

import type { PantryItem } from '@repo/fond/contract/fond';
import * as FondFiles from '@repo/fond/runtime/fond-files.server';
import * as Catalog from '@repo/fond/service/catalog';
import { Effect } from 'effect';

const catalog = await Effect.runPromise(FondFiles.loadFondCatalog());

function makePantryItem(itemId: string, level: PantryItem['level'] = 'full'): PantryItem {
  return {
    id: `lot-${itemId}`,
    spaceId: 'general',
    itemId,
    displayName: itemId,
    rawInput: itemId,
    storage: 'pantry',
    amount: 1,
    unit: 'each',
    level,
    matchStatus: 'verified',
    suggestedItemId: null,
    suggestedName: null,
    confidence: 1,
    addedBy: 'brendan',
    useBy: null,
    createdAt: '2026-12-14T00:00:00.000Z',
    updatedAt: '2026-12-14T00:00:00.000Z',
  };
}

describe('parsePantryLines', () => {
  test('verifies exact matches and extracts quantities and storage hints', () => {
    const parsed = Catalog.parsePantryLines(
      '2 lb chicken breast\nground turkey, shrimp\nfrozen blueberries\ngranola',
      catalog.ingredients,
      catalog.concepts,
    );
    expect(parsed).toHaveLength(5);
    expect(parsed[0]).toMatchObject({
      itemId: 'chicken-breast',
      amount: 2,
      unit: 'lb',
      matchStatus: 'verified',
      confidence: 1,
    });
    expect(parsed[1]).toMatchObject({
      itemId: 'ground-turkey',
      matchStatus: 'verified',
      confidence: 1,
    });
    expect(parsed[2]).toMatchObject({
      itemId: 'shrimp',
      matchStatus: 'verified',
      confidence: 1,
    });
    expect(parsed[3]).toMatchObject({
      itemId: 'frozen-blueberries',
      storage: 'freezer',
      matchStatus: 'verified',
      confidence: 1,
    });
    expect(parsed[4]).toMatchObject({
      itemId: 'granola',
      storage: 'pantry',
      matchStatus: 'verified',
      confidence: 1,
    });
  });

  test('guards against false positives like tortilla chips and popcorn', () => {
    const parsed = Catalog.parsePantryLines(
      'tortilla chips\npopcorn',
      catalog.ingredients,
      catalog.concepts,
    );
    expect(parsed).toHaveLength(2);

    const chips = parsed[0];
    expect(chips?.matchStatus).toBe('needs-review');
    expect(chips?.itemId).toBe('custom:tortilla-chips');
    expect(chips?.displayName).toBe('Tortilla chips');
    expect(chips?.suggestedItemId).toBe('flour-tortilla');
    expect(chips?.confidence).toBeLessThan(0.85);

    const popcorn = parsed[1];
    expect(popcorn?.matchStatus).toBe('needs-review');
    expect(popcorn?.itemId).toBe('custom:popcorn');
    expect(popcorn?.displayName).toBe('Popcorn');
    expect(popcorn?.suggestedItemId).toBe('frozen-corn');
    expect(popcorn?.confidence).toBeLessThan(0.85);
  });

  test('marks unknown foods as custom with sensible default storage', () => {
    const parsed = Catalog.parsePantryLines(
      'dragonfruit kombucha\nfrozen acai bowls',
      catalog.ingredients,
      catalog.concepts,
    );
    expect(parsed[0]).toMatchObject({
      matchStatus: 'custom',
      itemId: 'custom:dragonfruit-kombucha',
      storage: 'pantry',
      suggestedItemId: null,
    });
    expect(parsed[1]).toMatchObject({
      matchStatus: 'custom',
      itemId: 'custom:frozen-acai-bowls',
      storage: 'freezer',
      suggestedItemId: null,
    });
  });
});

describe('scoreRecipesAgainstPantry', () => {
  test('ranks ready and almost-ready recipes first and ignores items at level out', () => {
    const hardBoiled = catalog.recipes.find((recipe) => recipe.id === 'hard-boiled-eggs');
    expect(hardBoiled).toBeDefined();

    const requiredIds = (hardBoiled?.ingredients ?? [])
      .filter((ing) => !ing.optional)
      .map((ing) => ing.item);
    const stocked = requiredIds.map((id) => makePantryItem(id, 'full'));
    const matchesWithEggs = Catalog.scoreRecipesAgainstPantry(catalog.recipes, stocked);
    const readyHardBoiled = matchesWithEggs.find((match) => match.recipe.id === 'hard-boiled-eggs');
    expect(readyHardBoiled?.readyNow).toBe(true);
    expect(readyHardBoiled?.missingCount).toBe(0);
    expect(matchesWithEggs[0]?.readyNow).toBe(true);

    const outOfStock = requiredIds.map((id) => makePantryItem(id, 'out'));
    const matchesOut = Catalog.scoreRecipesAgainstPantry(catalog.recipes, outOfStock);
    const outHardBoiled = matchesOut.find((match) => match.recipe.id === 'hard-boiled-eggs');
    expect(outHardBoiled?.readyNow).toBe(false);
    expect(outHardBoiled?.haveCount).toBe(0);
  });
});
