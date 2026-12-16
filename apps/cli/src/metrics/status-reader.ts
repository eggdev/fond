import type { WorkflowRun } from '@/metrics/compute';

type ApiCheckRun = {
  name: string;
  status: string;
  conclusion: string | null;
  completed_at: string | null;
};
type List = <T>(route: string, key?: string) => Promise<T[]>;
type Limit = <T>(task: () => Promise<T>) => Promise<T>;

/** Local CI publishes commit statuses, including pending and final transitions. */
export function statusReader(repo: string, list: List, limit: Limit) {
  async function checkRuns(sha: string, filter: 'latest' | 'all'): Promise<ApiCheckRun[]> {
    const statuses = await list<{ context: string; state: string; created_at: string; id: number }>(
      `repos/${repo}/commits/${sha}/statuses`,
    );
    const seen = new Set<string>();
    return statuses
      .toSorted((a, b) => b.id - a.id)
      .filter((status) => {
        if (filter === 'latest' && seen.has(status.context)) {
          return false;
        }
        seen.add(status.context);
        return true;
      })
      .map((status) => {
        const pending = status.state === 'pending';
        const conclusion = status.state === 'success' ? 'success' : 'failure';
        return {
          name: status.context,
          status: pending ? 'in_progress' : 'completed',
          conclusion: pending ? null : conclusion,
          completed_at: pending ? null : status.created_at,
        };
      });
  }

  /** Each pending-to-final CI status pair on the merged PR heads. */
  async function ciRuns(shas: string[]): Promise<WorkflowRun[]> {
    const groups = await Promise.all(
      [...new Set(shas)].map((sha) =>
        limit(async () => {
          const statuses = await list<{
            context: string;
            state: string;
            created_at: string;
            id: number;
          }>(`repos/${repo}/commits/${sha}/statuses`);
          const pending = new Map<string, string>();
          const runs: WorkflowRun[] = [];
          for (const status of statuses.toSorted((a, b) => a.id - b.id)) {
            if (status.state === 'pending') {
              pending.set(status.context, status.created_at);
            } else {
              const started = pending.get(status.context);
              if (started) {
                runs.push({
                  conclusion: status.state === 'success' ? 'success' : 'failure',
                  runStartedAt: started,
                  updatedAt: status.created_at,
                });
                pending.delete(status.context);
              }
            }
          }
          return runs;
        }),
      ),
    );
    return groups.flat();
  }
  return { checkRuns, ciRuns };
}
