import { afterEach, expect, test } from 'bun:test';

import * as Commands from '@features/fond/model/quick-actions-commands';
import * as Helpers from '@features/fond/model/quick-actions-helpers';
import * as Logic from '@features/fond/model/quick-actions-logic';
import * as Types from '@features/fond/model/quick-actions-types';
import * as Contract from '@repo/fond/contract/fond';
import { fondClient } from '@repo/fond/runtime/client';
import * as FondApiOrigin from '@repo/fond/ui/api-origin';
import * as Define from '@repo/sync/contract/define';
import * as Pool from '@repo/sync/runtime/pool';
import * as PoolState from '@repo/sync/testing/pool-state';
import * as Client from '@repo/sync/ui/client';
import { Effect, Layer } from 'effect';
import type { Scope } from 'effect';
import { Component } from 'effect/ui';
import { TestHost } from 'effect/ui/testing';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  FondApiOrigin.setApiOrigin('');
  FondApiOrigin.setAuthToken(null);
});

const QuickActionsHarness = Component.define(Logic.quickActionsDefinition)
  .make({
    ...Logic.quickActionsLogic,
    view: (h, model) => {
      const ctx = Logic.deriveQuickActionsContext(model, h.queries, h.props.activeProfileId);
      return h.el('div').children(`${model.sheetMode}:${ctx.openShoppingCount}`);
    },
  })
  .pipe(Component.provide(Commands.QuickActionsCommandsLayer));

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

function runWithPool<A>(
  pool: ReturnType<typeof createFondPool>,
  body: Effect.Effect<A, unknown, TestHost.TestHost | Client.ClientSync | Scope.Scope>,
) {
  return Effect.runPromise(
    Effect.scoped(body).pipe(
      Effect.provide(Layer.mergeAll(TestHost.layer(), Client.ClientSync.layer(pool))),
    ),
  );
}

type CapturedCall = {
  readonly url: string;
  readonly authHeader: string | null;
  readonly body: unknown;
};

function extractRequestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') {
    return input;
  }
  return input instanceof URL ? input.href : input.url;
}

function stubJsonFetch(
  handler: (call: CapturedCall) => { readonly status: number; readonly body: unknown },
): CapturedCall[] {
  const calls: CapturedCall[] = [];
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const url = extractRequestUrl(input);
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : null;
    const call: CapturedCall = { url, authHeader: headers.get('authorization'), body };
    calls.push(call);
    const reply = handler(call);
    return Promise.resolve(Response.json(reply.body, { status: reply.status }));
  }) as typeof fetch;
  return calls;
}

test('opens menu, switches sheets, and emits navigation events', async () => {
  const pool = createFondPool();
  await runWithPool(
    pool,
    Effect.gen(function* () {
      const qa = yield* TestHost.mount(QuickActionsHarness, {});
      yield* TestHost.settle;
      expect(qa.model()?.sheetMode).toBe('closed');
      qa.send(Types.QuickActionsMessage.OpenedMenu());
      yield* TestHost.settle;
      expect(qa.model()?.sheetMode).toBe('menu');
      for (const mode of ['track-meal', 'add-groceries', 'agent-chat'] as const) {
        qa.send(Types.QuickActionsMessage.OpenedSheet({ mode }));
        yield* TestHost.settle;
        expect(qa.model()?.sheetMode).toBe(mode);
      }
      for (const msg of [
        Types.QuickActionsMessage.TappedAccount(),
        Types.QuickActionsMessage.TappedOpenShoppingList(),
        Types.QuickActionsMessage.TappedOpenPantry(),
        Types.QuickActionsMessage.TappedOpenToday(),
      ]) {
        qa.send(Types.QuickActionsMessage.OpenedSheet({ mode: 'agent-chat' }));
        qa.send(msg);
        yield* TestHost.settle;
        expect(qa.model()?.sheetMode).toBe('closed');
      }
    }),
  );
});

test('parses meal photo with Bearer auth, edits title & macros, and saves synced MealLog', async () => {
  const pool = createFondPool();
  FondApiOrigin.setApiOrigin('https://fond.example.test');
  FondApiOrigin.setAuthToken('tok-secret');

  const calls = stubJsonFetch(() => ({
    status: 200,
    body: {
      meal: {
        title: 'Grilled salmon plate',
        mealSlot: 'dinner',
        kcal: 620,
        proteinG: 46,
        carbsG: 38,
        fatG: 30,
        confidence: 0.88,
        items: ['salmon fillet', 'jasmine rice', 'asparagus'],
        notes: 'Light olive oil drizzle',
      },
      savedMealId: null,
      runtime: 'dgx-neon',
    },
  }));

  await runWithPool(
    pool,
    Effect.gen(function* () {
      const qa = yield* TestHost.mount(QuickActionsHarness, { activeProfileId: 'brendan' });
      yield* TestHost.settle;

      qa.send(Types.QuickActionsMessage.OpenedSheet({ mode: 'track-meal' }));
      qa.send(Types.QuickActionsMessage.SelectedMealSlot({ mealSlot: 'dinner' }));
      qa.send(
        Types.QuickActionsMessage.SelectedPhoto({
          base64: 'YWJjMTIz',
          mimeType: 'image/jpeg',
          previewUri: 'data:image/jpeg;base64,YWJjMTIz',
          label: 'salmon.jpg',
        }),
      );
      qa.send(Types.QuickActionsMessage.UpdatedMealNote({ value: 'Dinner plate' }));
      qa.send(Types.QuickActionsMessage.SubmittedMealParse());
      yield* TestHost.settle;

      expect(calls).toHaveLength(1);
      expect(calls[0]?.url).toBe('https://fond.example.test/api/fond/photo/meal');
      expect(calls[0]?.authHeader).toBe('Bearer tok-secret');
      expect(qa.model()?.parsedMeal?.title).toBe('Grilled salmon plate');
      expect(qa.model()?.mealRuntime).toBe('dgx-neon');

      qa.send(Types.QuickActionsMessage.EditedParsedMealTitle({ value: 'Salmon & Rice Bowl' }));
      qa.send(Types.QuickActionsMessage.EditedParsedMealMacro({ field: 'kcal', value: '680' }));
      qa.send(Types.QuickActionsMessage.EditedParsedMealMacro({ field: 'proteinG', value: '52' }));
      yield* TestHost.settle;
      expect(qa.model()?.parsedMeal?.kcal).toBe(680);
      expect(qa.model()?.parsedMeal?.proteinG).toBe(52);

      qa.send(Types.QuickActionsMessage.SubmittedSaveMeal());
      yield* TestHost.settle;

      const mealIds = pool.ids(Contract.mealLogRecord);
      expect(mealIds).toHaveLength(1);
      const saved = pool.get(Contract.mealLogRecord, mealIds[0] ?? '');
      expect(saved?.title).toBe('Salmon & Rice Bowl');
      expect(saved?.kcal).toBe(680);
      expect(saved?.proteinG).toBe(52);
      expect(saved?.source).toBe('photo');
      expect(qa.model()?.parsedMeal).toBeNull();
      expect(qa.model()?.mealSuccess).toContain('Salmon & Rice Bowl');
    }),
  );
});

test('parses receipt photo, toggles item selection, and appends only selected pantry lots', async () => {
  const pool = createFondPool();
  FondApiOrigin.setApiOrigin('https://fond.example.test');
  stubJsonFetch(() => ({
    status: 200,
    body: {
      store: 'Trader Joes',
      items: [
        {
          rawLine: 'ORG CHKN BRST 1.5LB',
          itemId: 'chicken-breast',
          displayName: 'Chicken breast',
          storage: 'fridge',
          amount: 680,
          unit: 'g',
          matchStatus: 'verified',
          suggestedItemId: null,
          suggestedName: null,
          confidence: 0.96,
        },
        {
          rawLine: 'TORTILLA CHIPS',
          itemId: 'custom:tortilla-chips',
          displayName: 'Tortilla chips',
          storage: 'pantry',
          amount: 1,
          unit: 'bag',
          matchStatus: 'needs-review',
          suggestedItemId: 'flour-tortilla',
          suggestedName: 'Flour tortilla',
          confidence: 0.62,
        },
      ],
      savedCount: 0,
      runtime: 'dgx-neon',
    },
  }));

  await runWithPool(
    pool,
    Effect.gen(function* () {
      const qa = yield* TestHost.mount(QuickActionsHarness, {});
      yield* TestHost.settle;
      qa.send(Types.QuickActionsMessage.OpenedSheet({ mode: 'add-groceries' }));
      qa.send(Types.QuickActionsMessage.UpdatedReceiptNote({ value: 'Trader Joes run' }));
      qa.send(Types.QuickActionsMessage.SubmittedReceiptParse());
      yield* TestHost.settle;
      expect(qa.model()?.receiptStore).toBe('Trader Joes');
      expect(qa.model()?.parsedReceiptItems).toHaveLength(2);
      expect(qa.model()?.parsedReceiptItems[0]?.rawInput).toBe('ORG CHKN BRST 1.5LB');
      expect(qa.model()?.parsedReceiptItems.every((item) => item.selected)).toBe(true);
      qa.send(Types.QuickActionsMessage.ToggledReceiptItem({ index: 1 }));
      yield* TestHost.settle;
      expect(qa.model()?.parsedReceiptItems[1]?.selected).toBe(false);
      qa.send(Types.QuickActionsMessage.SubmittedSaveReceipt());
      yield* TestHost.settle;
      const lotIds = pool.ids(Contract.pantryItemRecord);
      expect(lotIds).toHaveLength(1);
      const lot = pool.get(Contract.pantryItemRecord, lotIds[0] ?? '');
      expect(lot?.displayName).toBe('Chicken breast');
      expect(qa.model()?.receiptSuccess).toBe('Added 1 item to pantry.');
      expect(qa.model()?.parsedReceiptItems).toHaveLength(0);
    }),
  );
});

test('sends agent chat message, keeps thread across sheet close, and tracks open shopping count', async () => {
  const pool = createFondPool();
  const baseItem = { spaceId: 'general', quantity: '', note: '', addedBy: 'brendan' };
  pool.run(Contract.addShoppingItem, {
    ...baseItem,
    name: 'Shaved steak',
    aisle: 'meat',
    checked: false,
  });
  pool.run(Contract.addShoppingItem, {
    ...baseItem,
    name: 'Limes',
    aisle: 'produce',
    checked: true,
  });
  FondApiOrigin.setApiOrigin('https://fond.example.test');
  const calls = stubJsonFetch(() => ({
    status: 200,
    body: {
      reply: 'Logged your chicken bowl and checked off protein hit for today.',
      executedActions: [
        { kind: 'log_meal', summary: 'Logged Chicken rice bowl (560 kcal · 48g P)' },
        { kind: 'save_checkin', summary: 'Marked protein hit for today' },
      ],
      model: 'gemini-4-neon',
      runtime: 'dgx-neon',
    },
  }));

  await runWithPool(
    pool,
    Effect.gen(function* () {
      const qa = yield* TestHost.mount(QuickActionsHarness, {});
      yield* TestHost.settle;
      expect(qa.text()).toBe('closed:1');

      qa.send(Types.QuickActionsMessage.OpenedSheet({ mode: 'agent-chat' }));
      qa.send(
        Types.QuickActionsMessage.TappedStarterPrompt({
          prompt: Logic.AGENT_STARTER_PROMPTS[2] ?? 'Log lunch',
        }),
      );
      yield* TestHost.settle;

      expect(calls).toHaveLength(1);
      expect(calls[0]?.url).toBe('https://fond.example.test/api/fond/agent/chat');
      const entries = qa.model()?.chatMessages ?? [];
      expect(entries).toHaveLength(2);
      expect(entries[0]?.role).toBe('user');
      expect(entries[1]?.role).toBe('assistant');
      expect(entries[1]?.content).toContain('Logged your chicken bowl');
      expect(entries[1]?.actions).toHaveLength(2);
      expect(entries[1]?.runtime).toBe('dgx-neon');

      qa.send(Types.QuickActionsMessage.ClosedSheet());
      yield* TestHost.settle;
      expect(qa.model()?.sheetMode).toBe('closed');
      expect(qa.model()?.chatMessages).toHaveLength(2);

      // Re-opening preserves chat and ClearedChat resets messages + storage cleanly
      qa.send(Types.QuickActionsMessage.OpenedSheet({ mode: 'agent-chat' }));
      yield* TestHost.settle;
      expect(qa.model()?.chatMessages).toHaveLength(2);
      qa.send(Types.QuickActionsMessage.ClearedChat());
      yield* TestHost.settle;
      expect(qa.model()?.chatMessages).toHaveLength(0);
    }),
  );
});

test('parses decimal macro edits safely and clears parsedMeal after auto-save', () => {
  expect(Helpers.parseNonNegativeInt('12.5')).toBe(13);
  expect(Helpers.parseNonNegativeInt('')).toBe(0);
  const autoSaved = Helpers.mealParseSuccessPatch(
    {
      title: 'Protein oats',
      mealSlot: 'breakfast',
      kcal: 420,
      proteinG: 34,
      carbsG: 50,
      fatG: 9,
      confidence: 0.9,
      items: ['oats'],
      notes: '',
    },
    'meal-123',
    'dgx-neon',
  );
  expect(autoSaved.parsedMeal).toBeNull();
  expect(autoSaved.mealSuccess).toContain('Protein oats');
});
