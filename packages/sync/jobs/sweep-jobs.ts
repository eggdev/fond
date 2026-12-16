import { job } from '@repo/sync/contract/job';
import * as Jobs from '@repo/sync/repo/jobs';
import { Database } from '@repo/sync/service/database';
import * as ServiceJobs from '@repo/sync/service/jobs';
import { Clock, Duration, Effect } from 'effect';

/** Done jobs stay this long, for a person to read, then this job deletes them. */
const keepDoneJobs = Duration.days(7);

/**
 * The declaration of the sweep job. The sync engine has no contract of its
 * own, so the job declares itself here, next to its code, not in a
 * `defineContract`.
 */
const sweepJobDeclaration = job('sync/sweep-jobs', { payload: {} });

/** Deletes done jobs older than seven days. Failed jobs stay. */
const sweepJobs = ServiceJobs.defineJob(sweepJobDeclaration, () =>
  Effect.gen(function* () {
    const db = yield* Database;
    const now = yield* Clock.currentTimeMillis;
    yield* Jobs.deleteDoneJobs(db, new Date(now - Duration.toMillis(keepDoneJobs)));
  }),
);

/** Sweeps the outbox once an hour. */
export const sweepJobsHourly = ServiceJobs.defineSchedule('sync/sweep-jobs', {
  every: '1 hour',
  job: sweepJobs,
  payload: {},
});
