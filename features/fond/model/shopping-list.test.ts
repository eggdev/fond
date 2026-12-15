import { expect, test } from 'bun:test';

import * as AddShopping from '@features/fond/model/add-shopping-lines';
import * as Fond from '@features/fond/model/fond';
import * as Messages from '@features/fond/model/fond-messages';
import * as Contract from '@repo/fond/contract/fond';
import { fondClient } from '@repo/fond/runtime/client';
import * as Auth from '@repo/identity/ui/auth';
import * as Define from '@repo/sync/contract/define';
import * as Pool from '@repo/sync/runtime/pool';
import * as PoolState from '@repo/sync/testing/pool-state';
import * as Client from '@repo/sync/ui/client';
import { Effect, Layer } from 'effect';
import { Component } from 'effect/ui';
import { TestHost } from 'effect/ui/testing';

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

const FondHarness = Component.define(Fond.fondDefinition)
  .make({
    ...Fond.fondLogic,
    view: (h, model) => {
      const { state } = Fond.fondContent(model, h.queries);
      return h
        .el('div')
        .children(
          `${model.pantryTab}:${state.uncheckedShoppingCount}:${state.checkedShoppingCount}`,
        );
    },
  })
  .pipe(Component.provide(Fond.fondLayers));

test('parseShoppingLines infers aisles, extracts quantities, and skips open duplicates', () => {
  const parsed = AddShopping.parseShoppingLines(
    '2 lb shaved steak, limes, Greek yogurt\nfrozen berries\nsourdough bread, chimichurri, paper towels, LIMES',
    ['Greek yogurt'],
  );

  expect(parsed.rawCount).toBe(8);
  expect(parsed.items).toEqual([
    { name: 'Shaved steak', quantity: '2 lb', aisle: 'meat' },
    { name: 'Limes', quantity: '', aisle: 'produce' },
    { name: 'Frozen berries', quantity: '', aisle: 'frozen' },
    { name: 'Sourdough bread', quantity: '', aisle: 'bakery' },
    { name: 'Chimichurri', quantity: '', aisle: 'pantry' },
    { name: 'Paper towels', quantity: '', aisle: 'other' },
  ]);
});

test('FondScreen adds shopping lines, toggles checked, moves checked to pantry, and clears checked', async () => {
  const pool = createFondPool();

  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const mounted = yield* TestHost.mount(FondHarness, {
          section: 'pantry',
          initialPantryTab: 'shopping',
        });
        yield* TestHost.settle;
        expect(mounted.model()?.pantryTab).toBe('shopping');

        mounted.send(
          Messages.FondMessage.UpdatedShoppingDraft({
            value: 'chicken breast, limes, Greek yogurt',
          }),
        );
        mounted.send(Messages.FondMessage.SubmittedShoppingLines());
        yield* TestHost.settle;

        expect(pool.ids(Contract.shoppingListItemRecord)).toHaveLength(3);
        expect(mounted.model()?.shoppingDraft).toBe('');
        expect(mounted.model()?.shoppingBanner).toBe('Added 3 items to your shopping list.');

        const rows = pool
          .ids(Contract.shoppingListItemRecord)
          .map((id) => pool.get(Contract.shoppingListItemRecord, id))
          .filter((row): row is Contract.ShoppingListItem => row !== undefined);
        const chicken = rows.find((item) => item.name === 'Chicken breast');
        const limes = rows.find((item) => item.name === 'Limes');
        expect(chicken?.aisle).toBe('meat');
        expect(limes?.aisle).toBe('produce');

        mounted.send(
          Messages.FondMessage.ToggledShoppingItem({ id: chicken?.id ?? '', checked: true }),
        );
        yield* TestHost.settle;
        expect(pool.get(Contract.shoppingListItemRecord, chicken?.id ?? '')?.checked).toBe(true);

        mounted.send(Messages.FondMessage.ClickedMoveCheckedToPantry());
        yield* TestHost.settle;

        expect(pool.ids(Contract.shoppingListItemRecord)).toHaveLength(2);
        const pantryIds = pool.ids(Contract.pantryItemRecord);
        expect(pantryIds).toHaveLength(1);
        expect(pool.get(Contract.pantryItemRecord, pantryIds[0] ?? '')?.itemId).toBe(
          'chicken-breast',
        );
        expect(mounted.model()?.shoppingBanner).toBe('Moved 1 item to your pantry.');

        mounted.send(
          Messages.FondMessage.ToggledShoppingItem({ id: limes?.id ?? '', checked: true }),
        );
        yield* TestHost.settle;
        mounted.send(Messages.FondMessage.ClickedClearCheckedShopping());
        yield* TestHost.settle;

        expect(pool.ids(Contract.shoppingListItemRecord)).toHaveLength(1);
        expect(mounted.model()?.shoppingBanner).toBe('Cleared 1 checked item.');
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(TestHost.layer(), Client.ClientSync.layer(pool), Auth.AuthClientNoop),
      ),
    ),
  );
});
