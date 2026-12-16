import { afterEach, expect, test } from 'bun:test';

import * as Contract from '@repo/fond/contract/fond';
import * as CheckinRepo from '@repo/fond/repo/daily-checkin';
import * as MealLogRepo from '@repo/fond/repo/meal-log';
import * as MealVoteRepo from '@repo/fond/repo/meal-vote';
import * as PantryRepo from '@repo/fond/repo/pantry-item';
import * as ShoppingRepo from '@repo/fond/repo/shopping-list';
import * as AgentRoutes from '@repo/fond/runtime/agent-routes.server';
import * as NeonAgent from '@repo/fond/service/neon-agent.server';
import * as TestingFond from '@repo/fond/testing/fond';
import { ActorsDev } from '@repo/identity/runtime/dev.server';
import { Actors } from '@repo/identity/service/actors';
import { Database } from '@repo/sync/service/database';
import * as EventLog from '@repo/sync/service/event-log';
import { Effect, Layer } from 'effect';
import { HttpServerRequest, HttpServerResponse } from 'effect/http';

afterEach(() => {
  NeonAgent.setNeonRunnerForTests(null);
});

const testLayer = () =>
  Layer.merge(
    EventLog.eventLog([Contract.fondContract]).pipe(Layer.provideMerge(TestingFond.FondTest())),
    ActorsDev,
  );

function postRequest(
  url: string,
  body: unknown,
  orgId = 'org-agent-test',
  extraHeaders?: globalThis.Record<string, string>,
) {
  return HttpServerRequest.fromWeb(
    new Request(url, {
      method: 'POST',
      body: JSON.stringify(body),
      headers: {
        'content-type': 'application/json',
        'x-dev-organization-id': orgId,
        ...extraHeaders,
      },
    }),
  );
}

test('multimodal routes enforce 401, 403 cross-space/origin, 400 mimeType/date/limits, and 413 payload caps', async () => {
  const lockedActors = Layer.succeed(Actors, {
    access: 'sign-in',
    fromHeaders: () => Effect.die('missing session'),
  });
  const lockedLayer = Layer.merge(
    EventLog.eventLog([Contract.fondContract]).pipe(Layer.provideMerge(TestingFond.FondTest())),
    lockedActors,
  );

  const unauthRes = await Effect.runPromise(
    AgentRoutes.fondParseMealPhotoRouteHandler
      .handle(postRequest('http://api.test/api/fond/photo/meal', { note: 'eggs' }))
      .pipe(Effect.provide(lockedLayer)),
  );
  expect(unauthRes.status).toBe(401);

  const checks = await Effect.runPromise(
    Effect.all([
      AgentRoutes.fondParseMealPhotoRouteHandler.handle(
        postRequest('http://api.test/api/fond/photo/meal', {}),
      ),
      AgentRoutes.fondParseMealPhotoRouteHandler.handle(
        postRequest('http://api.test/api/fond/photo/meal', {
          imageBase64: 'AAAA',
          mimeType: 'image/svg+xml',
        }),
      ),
      AgentRoutes.fondParseMealPhotoRouteHandler.handle(
        postRequest('http://api.test/api/fond/photo/meal', {
          note: 'eggs',
          date: '2026-13-40',
        }),
      ),
      AgentRoutes.fondParseMealPhotoRouteHandler.handle(
        postRequest('http://api.test/api/fond/photo/meal', {
          spaceId: 'unjoined-space',
          note: 'eggs',
          autoSave: true,
        }),
      ),
      AgentRoutes.fondAgentChatRouteHandler.handle(
        postRequest('http://api.test/api/fond/agent/chat', {
          spaceId: 'unjoined-space',
          messages: [{ role: 'user', content: 'hi' }],
        }),
      ),
      AgentRoutes.fondAgentChatRouteHandler.handle(
        postRequest(
          'http://api.test/api/fond/agent/chat',
          { spaceId: 'general', messages: [{ role: 'user', content: 'hi' }] },
          'org-agent-test',
          { origin: 'https://evil.example' },
        ),
      ),
      AgentRoutes.fondParseMealPhotoRouteHandler.handle(
        postRequest('http://api.test/api/fond/photo/meal', { note: 'eggs' }, 'org-agent-test', {
          'content-length': String(9 * 1024 * 1024),
        }),
      ),
    ]).pipe(Effect.provide(testLayer())),
  );
  expect(checks.map((res) => res.status)).toEqual([400, 400, 400, 403, 403, 403, 413]);
});

test('POST /api/fond/photo/meal estimates macros and auto-saves synced MealLog when requested', async () => {
  NeonAgent.setNeonRunnerForTests(() =>
    Effect.succeed({
      text: JSON.stringify({
        title: 'Steak and sweet potato',
        mealSlot: 'dinner',
        kcal: 720,
        proteinG: 58,
        carbsG: 54,
        fatG: 26,
        confidence: 0.88,
        items: ['sirloin steak', 'sweet potato', 'asparagus'],
        notes: 'Estimated 7oz lean sirloin',
      }),
      model: 'gemini-4-neon-medium',
      runtime: 'neon@local',
    }),
  );

  const result = await Effect.runPromise(
    Effect.gen(function* () {
      const previewRes = yield* AgentRoutes.fondParseMealPhotoRouteHandler.handle(
        postRequest('http://api.test/api/fond/photo/meal', {
          imageBase64: 'data:image/jpeg;base64,AAAA',
          mimeType: 'image/jpeg',
        }),
      );
      const savedRes = yield* AgentRoutes.fondParseMealPhotoRouteHandler.handle(
        postRequest('http://api.test/api/fond/photo/meal', {
          spaceId: 'general',
          profileId: 'brendan',
          date: '2026-12-15',
          imageBase64: 'data:image/jpeg;base64,AAAA',
          mimeType: 'image/jpeg',
          autoSave: true,
        }),
      );
      const db = yield* Database;
      const meals = yield* MealLogRepo.listMealLogs(db, 'org-agent-test');
      return { previewRes, savedRes, meals };
    }).pipe(Effect.provide(testLayer())),
  );

  expect(result.previewRes.status).toBe(200);
  const previewJson = (await HttpServerResponse.toWeb(result.previewRes).json()) as {
    savedMealId: string | null;
    meal: { title: string; kcal: number };
  };
  expect(previewJson.savedMealId).toBeNull();
  expect(previewJson.meal.kcal).toBe(720);

  expect(result.savedRes.status).toBe(200);
  const savedJson = (await HttpServerResponse.toWeb(result.savedRes).json()) as {
    savedMealId: string | null;
  };
  expect(savedJson.savedMealId).not.toBeNull();
  expect(result.meals).toHaveLength(1);
  expect(result.meals[0]).toMatchObject({
    id: savedJson.savedMealId,
    title: 'Steak and sweet potato',
    source: 'photo',
    proteinG: 58,
  });
});

test('POST /api/fond/photo/receipt matches items and appends new pantry lots when autoSave is true', async () => {
  NeonAgent.setNeonRunnerForTests(() =>
    Effect.succeed({
      text: JSON.stringify({
        store: 'Costco',
        items: [
          {
            rawLine: 'KS CHICKEN BREAST',
            displayName: 'chicken breast',
            amount: 3,
            unit: 'lb',
            storage: 'freezer',
          },
          {
            rawLine: 'TORTILLA CHIPS',
            displayName: 'tortilla chips',
            amount: 1,
            unit: 'bag',
            storage: 'pantry',
          },
        ],
      }),
      model: 'gemini-4-neon-medium',
      runtime: 'neon@spark',
    }),
  );

  const result = await Effect.runPromise(
    Effect.gen(function* () {
      const res = yield* AgentRoutes.fondParseReceiptPhotoRouteHandler.handle(
        postRequest('http://api.test/api/fond/photo/receipt', {
          spaceId: 'general',
          addedBy: 'brendan',
          note: 'Costco haul',
          autoSave: true,
        }),
      );
      const db = yield* Database;
      const lots = yield* PantryRepo.listPantryItems(db, 'org-agent-test');
      return { res, lots };
    }).pipe(Effect.provide(testLayer())),
  );

  expect(result.res.status).toBe(200);
  const json = (await HttpServerResponse.toWeb(result.res).json()) as {
    store: string;
    savedCount: number;
    items: ReadonlyArray<{ matchStatus: string }>;
  };
  expect(json.store).toBe('Costco');
  expect(json.savedCount).toBe(2);
  expect(result.lots).toHaveLength(2);
  expect(result.lots.find((lot) => lot.itemId === 'chicken-breast')?.storage).toBe('freezer');
  expect(result.lots.find((lot) => lot.rawInput === 'TORTILLA CHIPS')?.matchStatus).toBe(
    'needs-review',
  );
});

test('POST /api/fond/agent/chat executes log_meal, add_pantry_items, toggle_habit, and cast_meal_vote', async () => {
  NeonAgent.setNeonRunnerForTests(() =>
    Effect.succeed({
      text: JSON.stringify({
        reply:
          'Done! Logged your protein shake, added oats, checked off workout, and voted craving.',
        actions: [
          {
            kind: 'log_meal',
            title: 'Whey berry shake',
            mealSlot: 'snack',
            kcal: 310,
            proteinG: 40,
            carbsG: 28,
            fatG: 4,
            notes: 'Post-workout shake',
          },
          { kind: 'add_pantry_items', lines: ['2 lb chicken breast', 'tortilla chips'] },
          { kind: 'toggle_habit', field: 'workoutDone', value: true },
          { kind: 'cast_meal_vote', recipeId: 'shrimp-tacos-lime-slaw', vote: 'craving' },
        ],
      }),
      model: 'gemini-4-neon-medium',
      runtime: 'neon@local',
    }),
  );

  const result = await Effect.runPromise(
    Effect.gen(function* () {
      const res = yield* AgentRoutes.fondAgentChatRouteHandler.handle(
        postRequest('http://api.test/api/fond/agent/chat', {
          spaceId: 'general',
          profileId: 'brendan',
          date: '2026-12-15',
          messages: [{ role: 'user', content: 'Log my shake, add groceries, mark workout done!' }],
        }),
      );
      const db = yield* Database;
      return {
        res,
        meals: yield* MealLogRepo.listMealLogs(db, 'org-agent-test'),
        lots: yield* PantryRepo.listPantryItems(db, 'org-agent-test'),
        checkins: yield* CheckinRepo.listDailyCheckins(db, 'org-agent-test'),
        votes: yield* MealVoteRepo.listMealVotes(db, 'org-agent-test'),
      };
    }).pipe(Effect.provide(testLayer())),
  );

  expect(result.res.status).toBe(200);
  const json = (await HttpServerResponse.toWeb(result.res).json()) as {
    reply: string;
    executedActions: ReadonlyArray<{ kind: string; summary: string }>;
  };
  expect(json.reply).toContain('Logged your protein shake');
  expect(json.executedActions.map((a) => a.kind)).toEqual([
    'log_meal',
    'add_pantry_items',
    'toggle_habit',
    'cast_meal_vote',
  ]);
  expect(result.meals).toHaveLength(1);
  expect(result.meals[0]?.title).toBe('Whey berry shake');
  expect(result.lots).toHaveLength(2);
  expect(result.checkins[0]?.workoutDone).toBe(true);
  expect(result.votes[0]).toMatchObject({
    weekOf: '2026-12-14',
    recipeId: 'shrimp-tacos-lime-slaw',
    vote: 'craving',
  });
});

test('POST /api/fond/agent/chat returns HTTP 502 with safe generic error on NeonAgentError', async () => {
  NeonAgent.setNeonRunnerForTests(() =>
    Effect.fail(new NeonAgent.NeonAgentError({ reason: 'agy not logged in' })),
  );
  const res = await Effect.runPromise(
    AgentRoutes.fondAgentChatRouteHandler
      .handle(
        postRequest('http://api.test/api/fond/agent/chat', {
          spaceId: 'general',
          messages: [{ role: 'user', content: 'Hello?' }],
        }),
      )
      .pipe(Effect.provide(testLayer())),
  );
  expect(res.status).toBe(502);
  const body = (await HttpServerResponse.toWeb(res).json()) as { error: string };
  expect(body.error).not.toContain('agy not logged in');
  expect(body.error.length).toBeGreaterThan(0);
});

test('POST /api/fond/agent/chat executes add_shopping_items with dedup, toggle_shopping_item, and clear_checked_shopping_items', async () => {
  let turnNumber = 0;
  let secondTurnPrompt = '';
  NeonAgent.setNeonRunnerForTests((input) => {
    turnNumber += 1;
    if (turnNumber === 1) {
      return Effect.succeed({
        text: JSON.stringify({
          reply: 'Added shaved steak and limes to your household shopping list.',
          actions: [
            {
              kind: 'add_shopping_items',
              items: [
                { name: 'Shaved steak', quantity: '1 lb', aisle: 'meat', note: 'for tacos' },
                'limes',
                { name: 'shaved steak', quantity: '2 lb', aisle: 'meat', note: 'duplicate' },
              ],
            },
          ],
        }),
        model: 'gemini-4-neon-medium',
        runtime: 'neon@local',
      });
    }
    secondTurnPrompt = input.prompt;
    return Effect.succeed({
      text: JSON.stringify({
        reply:
          'Checked off shaved steak, cleared checked items, and skipped limes since it is already on your list.',
        actions: [
          { kind: 'add_shopping_items', items: ['Limes', 'Avocados'] },
          { kind: 'toggle_shopping_item', name: 'steak', checked: true },
          { kind: 'clear_checked_shopping_items' },
        ],
      }),
      model: 'gemini-4-neon-medium',
      runtime: 'neon@local',
    });
  });

  const result = await Effect.runPromise(
    Effect.gen(function* () {
      const firstRes = yield* AgentRoutes.fondAgentChatRouteHandler.handle(
        postRequest('http://api.test/api/fond/agent/chat', {
          spaceId: 'general',
          profileId: 'brendan',
          date: '2026-12-15',
          messages: [{ role: 'user', content: 'Add shaved steak and limes to the shopping list.' }],
        }),
      );
      const db = yield* Database;
      const afterFirst = yield* ShoppingRepo.listShoppingItems(db, 'org-agent-test', 'general');

      const secondRes = yield* AgentRoutes.fondAgentChatRouteHandler.handle(
        postRequest('http://api.test/api/fond/agent/chat', {
          spaceId: 'general',
          profileId: 'brendan',
          date: '2026-12-15',
          messages: [
            { role: 'user', content: 'Add avocados, check off steak, and clear checked items.' },
          ],
        }),
      );
      const afterSecond = yield* ShoppingRepo.listShoppingItems(db, 'org-agent-test', 'general');
      return { firstRes, afterFirst, secondRes, afterSecond };
    }).pipe(Effect.provide(testLayer())),
  );

  expect(result.firstRes.status).toBe(200);
  const firstJson = (await HttpServerResponse.toWeb(result.firstRes).json()) as {
    executedActions: ReadonlyArray<{ kind: string; summary: string }>;
  };
  expect(firstJson.executedActions).toEqual([
    { kind: 'add_shopping_items', summary: 'Added 2 items to shopping list' },
  ]);
  expect(result.afterFirst.map((i) => ({ name: i.name, aisle: i.aisle, qty: i.quantity }))).toEqual(
    expect.arrayContaining([
      { name: 'Shaved steak', aisle: 'meat', qty: '1 lb' },
      { name: 'limes', aisle: 'produce', qty: '' },
    ]),
  );
  expect(result.afterFirst).toHaveLength(2);

  expect(secondTurnPrompt).toContain('1 lb Shaved steak [meat]');
  expect(secondTurnPrompt).toContain('limes [produce]');

  expect(result.secondRes.status).toBe(200);
  const secondJson = (await HttpServerResponse.toWeb(result.secondRes).json()) as {
    executedActions: ReadonlyArray<{ kind: string; summary: string }>;
  };
  expect(secondJson.executedActions).toEqual([
    { kind: 'add_shopping_items', summary: 'Added Avocados to shopping list' },
    { kind: 'toggle_shopping_item', summary: 'Checked off Shaved steak' },
    { kind: 'clear_checked_shopping_items', summary: 'Cleared 1 checked item' },
  ]);
  expect(result.afterSecond.map((i) => i.name).toSorted()).toEqual(['Avocados', 'limes']);
});
