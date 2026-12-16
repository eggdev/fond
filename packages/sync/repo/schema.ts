/** Status of a background job in `sync_jobs`. */
type JobStatus = 'pending' | 'running' | 'done' | 'failed';

/** One job row from `sync_jobs`. */
export type JobRow = {
  readonly id: string;
  readonly organizationId: string | null;
  readonly name: string;
  readonly payload: unknown;
  readonly status: JobStatus;
  readonly attempts: number;
  readonly runAt: Date;
  readonly lockedUntil: Date | null;
  readonly lastError: string | null;
  readonly createdAt: Date;
  readonly finishedAt: Date | null;
};
