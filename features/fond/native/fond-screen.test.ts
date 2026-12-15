import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { FondScreen } from '@features/fond/native/fond-screen';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as Contract from '@repo/fond/contract/fond';
import { fondClient } from '@repo/fond/runtime/client';
import * as Define from '@repo/sync/contract/define';
import * as Pool from '@repo/sync/runtime/pool';
import * as PoolState from '@repo/sync/testing/pool-state';
import * as Client from '@repo/sync/ui/client';
import { Effect, Layer, Schema } from 'effect';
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

const Root = Native.component({ name: 'FondTest', model: Schema.Null, message: Schema.Never }).make(
  {
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => FondScreen(h, {}) }),
  },
);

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

test('the native screen renders its heading, appends pantry batches, and holds ambiguous matches for review', async () => {
  const pool = createFondPool();
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* Play.make(Root, {});
        yield* TestHost.settle;
        expect(play.root.all(Locator.text('Fond', { exact: true }))).toHaveLength(1);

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
        Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'), Client.ClientSync.layer(pool)),
      ),
    ),
  );
});
