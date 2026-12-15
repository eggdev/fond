import { expect, test } from 'bun:test';

import * as BabysitLog from '@tools/github/babysit-log';
import type { Round } from '@tools/github/babysit-log';

const now = '2026-11-04T12:00:00Z';

const round = (fields: Partial<Round> = {}): Round => ({
  at: now,
  run: 'https://x/run/1',
  event: 'schedule',
  triggers: ['open-thread'],
  head: 'abc1234def',
  sync: 'none',
  items: [],
  pushed: null,
  cost: { usd: 0.01, models: ['claude-haiku-5-5'] },
  outcome: 'done',
  note: '',
  ...fields,
});

test('the log survives its own comment, also with text that would close it', () => {
  const log = BabysitLog.addRound(BabysitLog.emptyLog(), round({ note: 'a --> b' }), [5, 5]);
  const parsed = BabysitLog.parseLog(`intro\n${BabysitLog.renderLog(log)}`);
  expect(parsed.answered).toEqual([5]);
  expect(parsed.rounds[0]?.note).toBe('a --> b');
  expect(BabysitLog.parseLog('no log here')).toEqual(BabysitLog.emptyLog());
  expect(BabysitLog.renderLog(log)).toStartWith('## Babysit log');
});

test('the log drops its oldest rounds to stay inside a comment', () => {
  const big = round({ note: 'x'.repeat(5000) });
  let log = BabysitLog.emptyLog();
  for (let i = 0; i < 30; i += 1) {
    log = BabysitLog.addRound(log, { ...big, head: `h${i}` }, [i]);
  }
  const kept = BabysitLog.fitted(log);
  expect(JSON.stringify(kept).length).toBeLessThanOrEqual(40_000);
  expect(kept.rounds.at(-1)?.head).toBe('h29');
  expect(kept.answered.length).toBe(30);
  expect(BabysitLog.renderLog(log).length).toBeLessThan(65_536);
});
