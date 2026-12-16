import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { RecordRow } from '@repo/sync/contract/record';
import type { Transaction } from '@repo/sync/types/protocol';
import { syncCacheKey } from '@repo/sync/types/records';
import type { PoolState as SyncPoolState } from '@repo/sync/types/records';

/**
 * Reads the live sync store cache of a web page from `localStorage`, where
 * Effect's `KeyValueStore` persists the confirmed snapshot and in-flight
 * transactions. See docs/contributing/end-to-end-testing.md#agent-and-pool.
 */

/** One record of the sync store, as the server sent it. */
export type PoolRow = RecordRow;

/** A transaction that the page ran and that the server has not answered yet. */
export type PoolPending = Transaction;

/** The cached tables and in-flight transactions stored for the page. */
export type PoolState = {
  readonly tables: SyncPoolState['tables'];
  readonly pending: ReadonlyArray<PoolPending>;
};

/** Reads the page's cached sync state from `localStorage`, or `undefined` when absent. */
export async function poolState(page: Page): Promise<PoolState | undefined> {
  const raw = await page.evaluate((key) => window.localStorage.getItem(key), syncCacheKey);
  if (!raw) {
    return undefined;
  }
  const parsed = JSON.parse(raw) as Partial<SyncPoolState>;
  return {
    tables: parsed.tables ?? {},
    pending: parsed.pending ?? [],
  };
}

/** The records of one model in the sync store, such as `Note`, or none when absent. */
export async function records(page: Page, model: string): Promise<ReadonlyArray<PoolRow>> {
  const state = await poolState(page);
  return state?.tables[model] ?? [];
}

/** The commands that the page has sent and the server has not answered yet, by name. */
async function pendingCommands(page: Page): Promise<string[]> {
  const state = await poolState(page);
  if (state === undefined) {
    return ['the sync store has no cached state yet'];
  }
  return state.pending.map((item) => item.command);
}

/**
 * Waits until every command that the page ran has its answer from the server,
 * which is an empty `pending` list. A failure shows the commands still pending.
 */
export async function settled(page: Page): Promise<void> {
  await expect
    .poll(() => pendingCommands(page), {
      message: 'The commands below still wait for the server. Each one must get its answer.',
      timeout: 15_000,
    })
    .toEqual([]);
}
