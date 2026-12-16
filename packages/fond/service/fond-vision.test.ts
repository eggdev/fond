import { afterEach, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import * as FondFiles from '@repo/fond/runtime/fond-files.server';
import * as FondVision from '@repo/fond/service/fond-vision.server';
import * as NeonAgent from '@repo/fond/service/neon-agent.server';
import { Effect } from 'effect';

afterEach(() => {
  NeonAgent.setNeonRunnerForTests(null);
});

describe('resolveAntigravityDirs', () => {
  test('prefers T3 antigravity-acp token when present, falls back to ~/.gemini/antigravity-cli', () => {
    const tmpHome = mkdtempSync(path.join(os.tmpdir(), 'fond-agy-dirs-'));
    try {
      expect(NeonAgent.resolveAntigravityDirs(tmpHome)).toEqual({
        geminiDir: path.join(tmpHome, '.gemini'),
        appDataDir: 'antigravity-cli',
        hasToken: false,
      });

      const cliDir = path.join(tmpHome, '.gemini', 'antigravity-cli');
      mkdirSync(cliDir, { recursive: true });
      writeFileSync(path.join(cliDir, 'antigravity-oauth-token'), 'tok');
      expect(NeonAgent.resolveAntigravityDirs(tmpHome)).toEqual({
        geminiDir: path.join(tmpHome, '.gemini'),
        appDataDir: 'antigravity-cli',
        hasToken: true,
      });

      const t3HashDir = path.join(tmpHome, '.t3', 'userdata', 'providers', 'antigravity', 'abc123');
      mkdirSync(path.join(t3HashDir, 'antigravity-acp'), { recursive: true });
      writeFileSync(path.join(t3HashDir, 'antigravity-acp', 'antigravity-oauth-token'), 'tok2');
      expect(NeonAgent.resolveAntigravityDirs(tmpHome)).toEqual({
        geminiDir: t3HashDir,
        appDataDir: 'antigravity-acp',
        hasToken: true,
      });
    } finally {
      rmSync(tmpHome, { recursive: true, force: true });
    }
  });
});

describe('extractJsonObject', () => {
  test('extracts fenced JSON and handles nested braces inside strings', () => {
    const raw =
      'Here is the result:\n```json\n{"reply":"Keep {protein} high","actions":[]}\n```\nDone.';
    expect(FondVision.extractJsonObject(raw)).toEqual({
      reply: 'Keep {protein} high',
      actions: [],
    });
    expect(FondVision.extractJsonObject('just plain text')).toBeNull();
  });
});

describe('fond-vision with mocked Neon runner', () => {
  test('parseMealWithNeon parses JSON and clamps macro integers safely', async () => {
    NeonAgent.setNeonRunnerForTests((input) => {
      expect(input.imageBase64).toBe('ZmFrZS1pbWFnZQ==');
      return Effect.succeed({
        text: '```json\n{"title":"Salmon poke bowl","mealSlot":"dinner","kcal":715.6,"proteinG":48.2,"carbsG":68,"fatG":-5,"confidence":1.4,"items":["salmon","rice"],"notes":"~6oz salmon"}\n```',
        model: 'gemini-4-neon-medium',
        runtime: 'neon@local',
      });
    });

    const result = await Effect.runPromise(
      FondVision.parseMealWithNeon({
        imageBase64: 'ZmFrZS1pbWFnZQ==',
        mimeType: 'image/jpeg',
        note: 'dinner poke',
        mealSlot: 'dinner',
      }),
    );

    expect(result.runtime).toBe('neon@local');
    expect(result.meal).toEqual({
      title: 'Salmon poke bowl',
      mealSlot: 'dinner',
      kcal: 716,
      proteinG: 48,
      carbsG: 68,
      fatG: 0,
      confidence: 1,
      items: ['salmon', 'rice'],
      notes: '~6oz salmon',
    });
  });

  test('parseReceiptWithNeon runs anti-false-positive catalog matching on extracted items', async () => {
    const catalog = await Effect.runPromise(FondFiles.loadFondCatalog());
    NeonAgent.setNeonRunnerForTests(() =>
      Effect.succeed({
        text: JSON.stringify({
          store: 'Trader Joes',
          items: [
            {
              rawLine: 'ORG CHKN BRST',
              displayName: 'chicken breast',
              amount: 2,
              unit: 'lb',
              storage: 'fridge',
            },
            {
              rawLine: 'TJ TORTILLA CHIPS',
              displayName: 'tortilla chips',
              amount: 1,
              unit: 'bag',
              storage: 'pantry',
            },
            {
              rawLine: 'WHITE CHEDDAR POPCORN',
              displayName: 'popcorn',
              amount: 1,
              unit: 'bag',
              storage: 'pantry',
            },
            {
              rawLine: 'MATCHA MOCHI',
              displayName: 'matcha mochi',
              amount: 1,
              unit: 'box',
              storage: 'freezer',
            },
          ],
        }),
        model: 'gemini-4-neon-medium',
        runtime: 'neon@spark',
      }),
    );

    const parsed = await Effect.runPromise(
      FondVision.parseReceiptWithNeon({
        note: 'Trader Joes receipt',
        ingredients: catalog.ingredients,
        concepts: catalog.concepts,
      }),
    );

    expect(parsed.store).toBe('Trader Joes');
    expect(parsed.runtime).toBe('neon@spark');
    expect(parsed.items).toHaveLength(4);
    expect(parsed.items[0]).toMatchObject({
      itemId: 'chicken-breast',
      matchStatus: 'verified',
      amount: 2,
      unit: 'lb',
    });
    expect(parsed.items[1]).toMatchObject({
      matchStatus: 'needs-review',
      suggestedItemId: 'flour-tortilla',
    });
    expect(parsed.items[2]).toMatchObject({
      matchStatus: 'needs-review',
      suggestedItemId: 'frozen-corn',
    });
    expect(parsed.items[3]).toMatchObject({
      matchStatus: 'custom',
      storage: 'freezer',
    });
  });

  test('runFondAgentTurn parses structured actions and falls back gracefully on plain text', async () => {
    let seenPrompt = '';
    NeonAgent.setNeonRunnerForTests((input) => {
      seenPrompt = input.prompt;
      return Effect.succeed({
        text: JSON.stringify({
          reply: 'Logged your turkey wrap, added eggs, and checked off creatine.',
          actions: [
            {
              kind: 'log_meal',
              title: 'Turkey avocado wrap',
              mealSlot: 'lunch',
              kcal: 510,
              proteinG: 42,
              carbsG: 44,
              fatG: 18,
            },
            { kind: 'add_pantry_items', lines: ['12 eggs', 'greek yogurt'] },
            { kind: 'toggle_habit', field: 'creatine', value: true },
            { kind: 'cast_meal_vote', recipeId: 'shrimp-tacos-lime-slaw', vote: 'craving' },
          ],
        }),
        model: 'gemini-4-neon-medium',
        runtime: 'neon@local',
      });
    });

    const baseContext = {
      date: '2026-12-15',
      activeProfile: null,
      profiles: [],
      todayMeals: [],
      todayCheckin: null,
      pantryItems: [],
      shoppingList: [],
      mealVotes: [],
      recipes: [],
    };

    const structured = await Effect.runPromise(
      FondVision.runFondAgentTurn({
        messages: [{ role: 'user', content: 'Log my turkey wrap and mark creatine done.' }],
        context: baseContext,
      }),
    );
    expect(seenPrompt).toContain('Date: 2026-12-15');
    expect(structured.actions).toHaveLength(4);
    expect(structured.actions[0]?.kind).toBe('log_meal');

    NeonAgent.setNeonRunnerForTests(() =>
      Effect.succeed({
        text: 'You have 85g protein left for today — try Greek yogurt with whey.',
        model: 'gemini-4-neon-medium',
        runtime: 'neon@local',
      }),
    );
    const plain = await Effect.runPromise(
      FondVision.runFondAgentTurn({
        messages: [{ role: 'user', content: 'How much protein do I have left?' }],
        context: baseContext,
      }),
    );
    expect(plain.reply).toContain('85g protein');
    expect(plain.actions).toEqual([]);
  });

  test('runFondAgentTurn sanitizes shopping list actions including shorthand strings and includes live shopping list in prompt', async () => {
    let seenPrompt = '';
    NeonAgent.setNeonRunnerForTests((input) => {
      seenPrompt = input.prompt;
      return Effect.succeed({
        text: JSON.stringify({
          reply:
            'Added steak and limes to your shopping list, checked off eggs, and cleared done items.',
          actions: [
            {
              kind: 'add_shopping_items',
              items: [
                { name: 'Shaved steak', quantity: '1 lb', aisle: 'meat', note: 'ribeye' },
                '1 lb chicken breast',
                'limes',
                'greek yogurt',
                'sourdough bread',
                'frozen berries',
                'olive oil',
              ],
            },
            { kind: 'toggle_shopping_item', name: 'Eggs', checked: true },
            { kind: 'clear_checked_shopping_items' },
          ],
        }),
        model: 'gemini-4-neon-medium',
        runtime: 'neon@local',
      });
    });

    const result = await Effect.runPromise(
      FondVision.runFondAgentTurn({
        messages: [{ role: 'user', content: 'Add steak and limes to the shopping list.' }],
        context: {
          date: '2026-12-15',
          activeProfile: null,
          profiles: [],
          todayMeals: [],
          todayCheckin: null,
          pantryItems: [],
          shoppingList: [
            {
              id: 'shop-ctx-1',
              spaceId: 'general',
              name: 'Eggs',
              quantity: '1 dozen',
              aisle: 'dairy',
              checked: false,
              note: '',
              addedBy: 'brendan',
              createdAt: '2026-12-15T10:00:00.000Z',
              updatedAt: '2026-12-15T10:00:00.000Z',
            },
            {
              id: 'shop-ctx-2',
              spaceId: 'general',
              name: 'Cilantro',
              quantity: '1 bunch',
              aisle: 'produce',
              checked: true,
              note: '',
              addedBy: 'brendan',
              createdAt: '2026-12-15T09:00:00.000Z',
              updatedAt: '2026-12-15T09:00:00.000Z',
            },
          ],
          mealVotes: [],
          recipes: [],
        },
      }),
    );

    expect(seenPrompt).toContain('Shopping list to buy (1): 1 dozen Eggs [dairy]');
    expect(seenPrompt).toContain('Shopping list checked (1): Cilantro');
    expect(seenPrompt).toContain('add_shopping_items');
    expect(result.actions).toEqual([
      {
        kind: 'add_shopping_items',
        items: [
          { name: 'Shaved steak', quantity: '1 lb', aisle: 'meat', note: 'ribeye' },
          { name: '1 lb chicken breast', quantity: '', aisle: 'meat', note: '' },
          { name: 'limes', quantity: '', aisle: 'produce', note: '' },
          { name: 'greek yogurt', quantity: '', aisle: 'dairy', note: '' },
          { name: 'sourdough bread', quantity: '', aisle: 'bakery', note: '' },
          { name: 'frozen berries', quantity: '', aisle: 'frozen', note: '' },
          { name: 'olive oil', quantity: '', aisle: 'pantry', note: '' },
        ],
      },
      { kind: 'toggle_shopping_item', name: 'Eggs', checked: true },
      { kind: 'clear_checked_shopping_items' },
    ]);
  });

  test('parseMealWithNeon and parseReceiptWithNeon fail with NeonAgentError on non-JSON output and cap turn actions', async () => {
    NeonAgent.setNeonRunnerForTests(() =>
      Effect.succeed({
        text: 'Sorry, I could not understand that image.',
        model: 'gemini-4-neon-medium',
        runtime: 'neon@local',
      }),
    );

    const mealExit = await Effect.runPromise(
      Effect.exit(FondVision.parseMealWithNeon({ note: 'lunch' })),
    );
    expect(mealExit._tag).toBe('Failure');

    const catalog = await Effect.runPromise(FondFiles.loadFondCatalog());
    const receiptExit = await Effect.runPromise(
      Effect.exit(
        FondVision.parseReceiptWithNeon({
          note: 'receipt',
          ingredients: catalog.ingredients,
          concepts: catalog.concepts,
        }),
      ),
    );
    expect(receiptExit._tag).toBe('Failure');

    const manyLines = globalThis.Array.from({ length: 40 }, (_, i) => `${'x'.repeat(240)}-${i}`);
    const manyActions = globalThis.Array.from({ length: 15 }, () => ({
      kind: 'add_pantry_items',
      lines: manyLines,
    }));
    NeonAgent.setNeonRunnerForTests(() =>
      Effect.succeed({
        text: JSON.stringify({ reply: 'Done', actions: manyActions }),
        model: 'gemini-4-neon-medium',
        runtime: 'neon@local',
      }),
    );

    const capped = await Effect.runPromise(
      FondVision.runFondAgentTurn({
        messages: [{ role: 'user', content: 'Add everything' }],
        context: {
          date: '2026-12-15',
          activeProfile: null,
          profiles: [],
          todayMeals: [],
          todayCheckin: null,
          pantryItems: [],
          shoppingList: [],
          mealVotes: [],
          recipes: [],
        },
      }),
    );
    expect(capped.actions).toHaveLength(10);
    const firstAction = capped.actions[0];
    expect(firstAction?.kind).toBe('add_pantry_items');
    if (firstAction?.kind === 'add_pantry_items') {
      expect(firstAction.lines).toHaveLength(30);
      expect(firstAction.lines[0]?.length).toBe(200);
    }
  });
});
