import { expect, test } from 'bun:test';

import * as ContractCommand from '@repo/sync/contract/command';
import * as Cache from '@repo/sync/runtime/cache';
import * as Pool from '@repo/sync/runtime/pool';
import * as PoolState from '@repo/sync/testing/pool-state';
import { syncCacheKey } from '@repo/sync/types/records';
import { Effect } from 'effect';
import { KeyValueStore } from 'effect/persistence';

const card = PoolState.testModel('Card', { id: 'string', title: 'string' });
const rename = PoolState.testCommand('cards/rename', { id: 'string', title: 'string' }, 'local');
const renameLocal = ContractCommand.localChange(rename, (draft, input) => {
  const current = draft.get(card, input.id);
  if (current) {
    draft.put(card, { ...current, title: input.title });
  }
});
const declared = { records: [card], commands: [rename] };

test('KeyValueStore hydrates confirmed records for the same contract digest and drops prior pending writes', async () => {
  const result = await Effect.runPromise(
    Effect.gen(function* () {
      const first = Pool.createPool([renameLocal], declared, { stamps: PoolState.testStamps() });
      first.load(
        PoolState.poolState({ lastSyncId: 4, tables: { Card: [{ id: 'a', title: 'Confirmed' }] } }),
      );
      first.run(rename, { id: 'a', title: 'Optimistic' });
      yield* Cache.writeCache(first, 'digest-v1');

      const warm = Pool.createPool([renameLocal], declared, { stamps: PoolState.testStamps() });
      yield* Cache.hydrateCache(warm, 'digest-v1');

      const mismatch = Pool.createPool([renameLocal], declared, { stamps: PoolState.testStamps() });
      yield* Cache.hydrateCache(mismatch, 'digest-v2');

      yield* Cache.clearCache();
      const kvs = yield* KeyValueStore.KeyValueStore;
      const afterClear = yield* kvs.get(syncCacheKey);

      return {
        warmTitle: warm.get(card, 'a')?.title,
        warmSyncId: warm.lastSyncId(),
        warmPending: warm.unsent().length,
        mismatchTitle: mismatch.get(card, 'a')?.title,
        afterClear,
      };
    }).pipe(Effect.provide(KeyValueStore.layerMemory)),
  );

  expect(result).toEqual({
    warmTitle: 'Confirmed',
    warmSyncId: 4,
    warmPending: 0,
    mismatchTitle: undefined,
    afterClear: undefined,
  });
});
