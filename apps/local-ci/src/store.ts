import { existsSync, readFileSync } from 'node:fs';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

import type { Outcome } from '@/plan';

/** One commit or target: its commit and the checks that ended for it. */
export type Seen = {
  sha: string;
  draft: boolean;
  done: globalThis.Record<string, 'done' | 'skipped'>;
  pending?: globalThis.Record<string, { outcome: Outcome; attempts: number; retryAt: number }>;
  skippedDrafts?: globalThis.Record<string, boolean[]>;
};

type Io = {
  now: () => number;
  api: (token: string, method: string, route: string, body?: unknown) => Promise<unknown>;
};

const maxDeliveryAttempts = 20;

const permanentDeliveryError = (error: unknown) =>
  /GitHub answered (404|410|422)\b/u.test(String(error));

/**
 * The persisted records in `state.json`, keyed by `<repo>@<sha>` for each commit
 * and `<repo>#<target>` for each target, and the delivery of their final statuses.
 */
export function createStore(stateDir: string, io: Io) {
  const stateFile = path.join(stateDir, 'state.json');
  const seen = new Map<string, Seen>(
    existsSync(stateFile) ? Object.entries(JSON.parse(readFileSync(stateFile, 'utf-8'))) : [],
  );
  // Keep old target records readable; commit records own each job's result.
  for (const [key, record] of seen) {
    const repo = key.split('#')[0];
    if (key.includes('#')) {
      const execution = `${repo}@${record.sha}`;
      const shared = seen.get(execution) ?? { ...record, done: {} };
      shared.done = { ...shared.done, ...record.done };
      seen.set(execution, shared);
    }
  }
  for (const record of seen.values()) {
    const skipped = Object.entries(record.done).filter(([, how]) => how === 'skipped');
    for (const [job] of skipped) {
      record.skippedDrafts ??= {};
      record.skippedDrafts[job] = [record.draft];
    }
    record.done = Object.fromEntries(
      Object.entries(record.done).filter(([, how]) => how === 'done'),
    );
  }
  let saving = Promise.resolve();
  async function save() {
    const prior = saving;
    const next = (async () => {
      try {
        await prior;
      } catch (error) {
        console.log(`The previous state save failed: ${String(error)}`);
      }
      await mkdir(stateDir, { recursive: true });
      await writeFile(`${stateFile}.tmp`, JSON.stringify(Object.fromEntries(seen), null, 2));
      await rename(`${stateFile}.tmp`, stateFile);
    })();
    saving = next;
    await next;
  }

  async function deliver(token: string, repo: string, sha: string, job: string, record: Seen) {
    const pending = record.pending?.[job];
    if (!pending || pending.retryAt > io.now()) {
      return;
    }
    try {
      await io.api(token, 'POST', `/repos/${repo}/statuses/${sha}`, {
        state: pending.outcome.state,
        description: pending.outcome.description,
        context: job,
      });
      delete record.pending?.[job];
    } catch (error) {
      pending.attempts += 1;
      if (permanentDeliveryError(error) || pending.attempts >= maxDeliveryAttempts) {
        console.log(
          `${repo}@${sha} ${job}: dropping status delivery after ${pending.attempts} attempt(s): ${String(error)}`,
        );
        delete record.pending?.[job];
      } else {
        pending.retryAt = io.now() + Math.min(300_000, 1000 * 2 ** Math.min(pending.attempts, 9));
        console.log(`${repo}@${sha} ${job}: status delivery will retry: ${String(error)}`);
      }
    }
    await save();
  }

  function remember(record: Seen, result: Outcome, job: string, draft: boolean) {
    if (result.cancelled) {
      return;
    }
    record.pending ??= {};
    record.pending[job] = { outcome: result, attempts: 0, retryAt: 0 };
    if (result.state === 'error' && !result.terminal) {
      return;
    }
    if (result.skipped) {
      record.skippedDrafts ??= {};
      record.skippedDrafts[job] = [...new Set([...(record.skippedDrafts[job] ?? []), draft])];
    } else {
      record.done[job] = 'done';
    }
  }

  async function retryStatuses(token: string) {
    for (const [execution, record] of seen) {
      if (!execution.includes('@')) {
        continue;
      }
      const repo = execution.split('@')[0] ?? '';
      for (const job of Object.keys(record.pending ?? {})) {
        await deliver(token, repo, record.sha, job, record);
      }
    }
  }

  return { seen, save, deliver, remember, retryStatuses };
}
