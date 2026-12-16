import { expect, test } from 'bun:test';

import * as Define from '@repo/sync/contract/define';
import * as EngineGroups from '@repo/sync/contract/engine-groups';
import { job as declareJob } from '@repo/sync/contract/job';
import * as ContractRecord from '@repo/sync/contract/record';
import * as Jobs from '@repo/sync/repo/jobs';
import * as RuntimeJobRunner from '@repo/sync/runtime/job-runner.server';
import { Database } from '@repo/sync/service/database';
import * as ServiceEventLog from '@repo/sync/service/event-log';
import * as ServiceJobs from '@repo/sync/service/jobs';
import { DatabaseTest } from '@repo/sync/testing/database';
import type { Change } from '@repo/sync/types/protocol';
import { Cause, Effect, Exit, Layer } from 'effect';

/** A card of the organization, which the job writes. */
const cardRecord = ContractRecord.record('Card', {
  fields: { id: 'string', title: 'string' },
  groups: [EngineGroups.organizationGroup.ofScope],
});

const change = (id: string): Change => ({
  model: 'Card',
  id,
  action: 'upsert',
  data: { id, title: id },
  groups: ['org:org-a'],
});

let runs = 0;
const cardDeclaration = declareJob('test/card', { payload: { id: 'string' } });
const card = ServiceJobs.defineJob(cardDeclaration, ({ id }, { commit }) =>
  Effect.gen(function* () {
    runs += 1;
    yield* commit(() => Effect.succeed([change(id)]));
  }),
);
const cardContract = Define.defineContract('test', {
  records: [cardRecord],
  commands: [],
  loads: [],
  jobs: [cardDeclaration],
});
const broken = ServiceJobs.defineJob(declareJob('test/broken', { payload: {} }), () =>
  Effect.fail(new Error('The vendor is down.')),
);

const services = Layer.mergeAll(
  ServiceEventLog.eventLog([cardContract]),
  ServiceJobs.OutboxLive,
).pipe(Layer.provideMerge(DatabaseTest()));

function run<A, E>(
  program: Effect.Effect<A, E, Database | ServiceEventLog.EventLog | ServiceJobs.Outbox>,
) {
  return Effect.runPromise(program.pipe(Effect.provide(services)));
}

/** Starts the job runner in a scope, then ends the scope. The exit says whether it started. */
function startRunner(runner: Layer.Layer<never, unknown, Database | ServiceEventLog.EventLog>) {
  return Effect.runPromiseExit(Effect.scoped(Layer.build(runner)).pipe(Effect.provide(services)));
}

function causeOf(exit: Exit.Exit<unknown, unknown>) {
  return Exit.isFailure(exit) ? Cause.pretty(exit.cause) : '';
}

test('a job exists only when the transaction that asked for it commits', async () => {
  const names = await run(
    Effect.gen(function* () {
      const db = yield* Database;
      const outbox = yield* ServiceJobs.Outbox;
      const log = yield* ServiceEventLog.EventLog;
      const options = { organizationId: 'org-a' };
      yield* log.commit('org-a', 'kept', (tx) =>
        outbox
          .enqueue(tx, card, { id: 'kept' }, { ...options, id: 'kept' })
          .pipe(Effect.as([change('kept')])),
      );
      yield* log
        .commit('org-a', 'dropped', (tx) =>
          outbox
            .enqueue(tx, card, { id: 'dropped' }, { ...options, id: 'dropped' })
            .pipe(Effect.andThen(Effect.fail('rolled back'))),
        )
        .pipe(Effect.ignore);
      return (yield* Jobs.jobsNamed(db, 'test/card')).map((job) => job.id);
    }),
  );
  expect(names).toEqual(['kept']);
});

test('a job runs once, its ID ignores a repeat, and its commit reaches the event log once', async () => {
  runs = 0;
  const result = await run(
    Effect.gen(function* () {
      const db = yield* Database;
      const outbox = yield* ServiceJobs.Outbox;
      const options = { id: 'card-1', organizationId: 'org-a' };
      yield* outbox.enqueue(db, card, { id: 'c1' }, options);
      yield* outbox.enqueue(db, card, { id: 'c1' }, options);
      const first = yield* RuntimeJobRunner.runDueJobs([card]);
      const second = yield* RuntimeJobRunner.runDueJobs([card]);
      const [job] = yield* Jobs.jobsNamed(db, 'test/card');
      const events = yield* db`
        SELECT sync_id FROM sync_events WHERE transaction_id = ${'job:card-1'}
      `;
      return { first, second, status: job?.status, events: events.length };
    }),
  );
  expect(result).toEqual({ first: 1, second: 0, status: 'done', events: 1 });
  expect(runs).toBe(1);
});

test('a failed job waits longer each time, then stays failed with its error', async () => {
  const [after, last] = await run(
    Effect.gen(function* () {
      const db = yield* Database;
      const outbox = yield* ServiceJobs.Outbox;
      yield* outbox.enqueue(db, broken, {}, { id: 'b1', organizationId: null });
      yield* RuntimeJobRunner.runDueJobs([broken]);
      const [retried] = yield* Jobs.jobsNamed(db, 'test/broken');
      // Make the job due at once, four more times, to reach the last attempt.
      for (let attempt = 0; attempt < 4; attempt += 1) {
        yield* db`UPDATE sync_jobs SET run_at = ${Date.now() - 1000}`;
        yield* RuntimeJobRunner.runDueJobs([broken]);
      }
      const [failed] = yield* Jobs.jobsNamed(db, 'test/broken');
      return [retried, failed];
    }),
  );
  expect(after?.status).toBe('pending');
  expect(after?.attempts).toBe(1);
  expect(after?.lastError).toContain('The vendor is down.');
  expect(after && after.runAt.getTime()).toBeGreaterThan(Date.now());
  expect(last?.status).toBe('failed');
  expect(last?.attempts).toBe(5);
  expect([
    RuntimeJobRunner.retryWait(0),
    RuntimeJobRunner.retryWait(3),
    RuntimeJobRunner.retryWait(20),
  ]).toEqual([1000, 8000, 300_000]);
});

test('a schedule asks for one job each interval, and a job with no runner fails', async () => {
  const schedule = ServiceJobs.defineSchedule('test/hourly', {
    every: '1 hour',
    job: card,
    payload: { id: 'h' },
  });
  const jobs = await run(
    Effect.gen(function* () {
      const db = yield* Database;
      yield* RuntimeJobRunner.askForScheduledJobs([schedule]);
      yield* RuntimeJobRunner.askForScheduledJobs([schedule]);
      yield* RuntimeJobRunner.runDueJobs<never>([]);
      return yield* Jobs.jobsNamed(db, 'test/card');
    }),
  );
  expect(jobs).toHaveLength(1);
  expect(jobs[0]?.id).toStartWith('schedule:test/hourly:');
  expect(jobs[0]?.lastError).toBe('This server has no job named test/card.');
});

test('a job that a contract declares and no runner lists stops the runner at its start', async () => {
  const exit = await startRunner(RuntimeJobRunner.JobRunner([], [], [cardContract], '1 hour'));
  expect(exit._tag).toBe('Failure');
  expect(causeOf(exit)).toContain(
    'The server app passes no job runner for: test/card. Add the jobs of each contract to the `jobs` list of the server app.',
  );
});

test('the same runner starts when it lists the declared job', async () => {
  const exit = await startRunner(RuntimeJobRunner.JobRunner([card], [], [cardContract], '1 hour'));
  expect(exit._tag).toBe('Success');
});

test('a job that no contract declares does not stop the runner', async () => {
  const exit = await startRunner(RuntimeJobRunner.JobRunner([card], [], [], '1 hour'));
  expect(exit._tag).toBe('Success');
});
