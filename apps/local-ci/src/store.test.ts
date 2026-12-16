import { expect, spyOn, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import type { Seen } from '@/store';
import { createStore } from '@/store';

function makeRecord(sha = 'a'.repeat(40)): Seen {
  return {
    sha,
    draft: false,
    done: { validate: 'done' },
  };
}

test('deliver drops pending status immediately on permanent 404/410/422 errors', async () => {
  for (const status of [404, 410, 422]) {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'local-ci-store-perm-'));
    const logSpy = spyOn(console, 'log').mockImplementation(() => {});
    try {
      const store = createStore(dir, {
        now: () => 1000,
        api: () =>
          Promise.reject(
            new Error(
              `GitHub answered ${status} to POST /repos/eggdev/clutch/statuses/${'a'.repeat(40)}`,
            ),
          ),
      });
      const record = makeRecord();
      store.remember(record, { state: 'success', description: 'Passed' }, 'validate', false);
      store.seen.set(`eggdev/clutch@${record.sha}`, record);

      await store.deliver('tok', 'eggdev/clutch', record.sha, 'validate', record);

      expect(record.pending?.['validate']).toBeUndefined();
      expect(logSpy).toHaveBeenCalledTimes(1);
    } finally {
      logSpy.mockRestore();
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

test('deliver retries transient 403/500 errors and drops after 20 failed attempts', async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'local-ci-store-retry-'));
  const logSpy = spyOn(console, 'log').mockImplementation(() => {});
  let clock = 10_000;
  let nextError = `GitHub answered 403 to POST /repos/eggdev/clutch/statuses/${'b'.repeat(40)}`;
  try {
    const store = createStore(dir, {
      now: () => clock,
      api: () => Promise.reject(new Error(nextError)),
    });
    const record = makeRecord('b'.repeat(40));
    store.remember(record, { state: 'failure', description: 'Failed' }, 'validate', false);
    store.seen.set(`eggdev/clutch@${record.sha}`, record);

    // Attempt 1 (403) schedules backoff retry and keeps pending item
    await store.deliver('tok', 'eggdev/clutch', record.sha, 'validate', record);
    expect(record.pending?.['validate']?.attempts).toBe(1);
    expect(record.pending?.['validate']?.retryAt).toBe(12_000);

    // Attempts 2..19 (500) continue retrying with capped backoff
    nextError = `GitHub answered 500 to POST /repos/eggdev/clutch/statuses/${'b'.repeat(40)}`;
    for (let attempt = 2; attempt < 20; attempt += 1) {
      clock = (record.pending?.['validate']?.retryAt ?? clock) + 1;
      await store.deliver('tok', 'eggdev/clutch', record.sha, 'validate', record);
      expect(record.pending?.['validate']?.attempts).toBe(attempt);
    }

    // Attempt 20 drops the status delivery permanently
    clock = (record.pending?.['validate']?.retryAt ?? clock) + 1;
    await store.deliver('tok', 'eggdev/clutch', record.sha, 'validate', record);
    expect(record.pending?.['validate']).toBeUndefined();
  } finally {
    logSpy.mockRestore();
    rmSync(dir, { recursive: true, force: true });
  }
});
