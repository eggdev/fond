import { expect, test } from 'bun:test';

import * as Client from '@repo/sync/ui/client';
import * as ReportLog from '@repo/sync/ui/report-log';
import { Effect, Fiber, Stream } from 'effect';

test('recovery reports remain observable after startup and stop with their scope', async () => {
  const log = ReportLog.createReportLog();
  const seen: ReadonlyArray<string>[] = [];
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const fiber = yield* Client.watchSnapshot(log.read, log.subscribe).pipe(
          Stream.take(3),
          Stream.runForEach((lines) =>
            Effect.sync(() => {
              seen.push(lines);
            }),
          ),
          Effect.forkChild,
        );
        yield* Effect.yieldNow;
        log.append('Storage is full; waiting changes are safe.');
        log.append('A stored record could not be read.');
        yield* Fiber.join(fiber);
      }),
    ),
  );
  expect(seen).toEqual([
    [],
    ['Storage is full; waiting changes are safe.'],
    ['Storage is full; waiting changes are safe.', 'A stored record could not be read.'],
  ]);
  const before = seen.length;
  log.append('After disposal');
  expect(seen).toHaveLength(before);
});
