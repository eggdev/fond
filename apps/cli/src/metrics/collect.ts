import type { Gh } from '@/doctor/remote';
import type { CheckRun, DryRunVerdict, MainCommit, MergedPull } from '@/metrics/compute';
import * as Compute from '@/metrics/compute';
import type { FactoryPull } from '@/metrics/factory';
import * as FactoryReader from '@/metrics/factory-reader';
import type { ApiPullCommit } from '@/metrics/factory-reader';
import * as Pulls from '@/metrics/pulls';
import type { PullShape } from '@/metrics/pulls';
import { statusReader } from '@/metrics/status-reader';

/** The marker that starts each dry-run comment of `tools/github/auto-merge.ts`. */
const dryRunMarker = '<!-- automerge-dry-run:';

/** How a reply of the retired Grade verdicts workflow starts. Its grades in the window still count. */
const gradedReply = "Graded on the owner's instruction";

/** The grading bot that a reply names: the login of the workflow's app token. */
const graderMarker = /<!-- grader:(\S+) -->/u;

/** A person or a bot, as the GitHub API reports one. */
type Account = { login?: string; type?: string } | null | undefined;

type TimelineEvent = {
  event?: string;
  actor?: Account;
  user?: Account;
  state?: string;
  body?: string;
  submitted_at?: string;
};
type ApiCommit = { sha: string; parents: { sha: string }[]; commit: { message: string } };

/** The timeline events in which a person acts on a pull request. */
const humanEvents = new Set([
  'merged',
  'auto_merge_enabled',
  'reviewed',
  'commented',
  'review_requested',
  'ready_for_review',
]);

const isPerson = (account: Account) =>
  account?.type === 'User' && !account.login?.endsWith('[bot]');

/**
 * Reads GitHub with `gh api` GET requests only. Each call names its route, so
 * `--repo` reads any repository that the token can read.
 */
export function githubReader(gh: Gh, repo: string, concurrency = 8) {
  async function get<T>(route: string): Promise<T> {
    const result = await gh(['api', route]);
    if (!result.ok) {
      throw new Error(`gh api ${route}: ${result.err.trim() || 'failed'}`);
    }
    return JSON.parse(result.out) as T;
  }

  /**
   * Every item of a list route, 100 to a page, until a short page. `key` names
   * the array in a page object, such as `items`. Pages are fetched with
   * `page=`, not `--paginate`, so any `gh` version works.
   */
  async function list<T>(route: string, key?: string): Promise<T[]> {
    const items: T[] = [];
    for (let page = 1; page <= 100; page += 1) {
      const sep = route.includes('?') ? '&' : '?';
      const body = await get<unknown>(`${route}${sep}per_page=100&page=${page}`);
      const found = (key ? (body as globalThis.Record<string, T[]>)[key] : body) as T[];
      items.push(...found);
      if (found.length < 100) {
        break;
      }
    }
    return items;
  }

  let ciLogin: string | undefined = process.env['CLUTCH_CI_LOGIN'];
  const login = async () => {
    if (!ciLogin) {
      const user = await get<{ login: string }>('user');
      ciLogin = user.login;
    }
  };

  let running = 0;
  const waiting: (() => void)[] = [];
  /** Runs `task` once fewer than `concurrency` tasks run. */
  async function limit<T>(task: () => Promise<T>) {
    if (running >= concurrency) {
      await new Promise<void>((resolve) => {
        waiting.push(resolve);
      });
    }
    running += 1;
    try {
      return await task();
    } finally {
      running -= 1;
      waiting.shift()?.();
    }
  }

  const { checkRuns, ciRuns } = statusReader(repo, list, limit);

  const factory = FactoryReader.factoryReader(repo, get, list);

  async function mergedPull(
    number: number,
  ): Promise<MergedPull & PullShape & FactoryPull & { headSha: string }> {
    const [pull, timeline, apiCommits, files] = await Promise.all([
      get<{
        title: string;
        body: string | null;
        created_at: string;
        merged_at: string;
        merged_by: Account;
        user: Account;
        labels: { name: string }[];
        head: { sha: string; ref: string };
        merge_commit_sha: string | null;
      }>(`repos/${repo}/pulls/${number}`),
      list<TimelineEvent>(`repos/${repo}/issues/${number}/timeline`),
      list<ApiPullCommit>(`repos/${repo}/pulls/${number}/commits`),
      list<{ filename: string; additions: number; deletions: number }>(
        `repos/${repo}/pulls/${number}/files`,
      ),
    ]);
    await login();
    const commits = apiCommits.map(FactoryReader.toPullCommit);
    const [runs, started] = await Promise.all([
      checkRuns(pull.head.sha, 'latest'),
      factory.inProgressAt(pull.title, pull.head.ref, commits[0]?.authoredAt),
    ]);
    const reviews = timeline
      .filter((event) => event.event === 'reviewed' && event.state !== 'pending')
      .map((event) => event.submitted_at)
      .filter((at): at is string => Boolean(at));
    const [firstReviewAt] = reviews.toSorted();
    const green = runs
      .filter((run) => run.conclusion === 'success' && run.completed_at)
      .map((run) => run.completed_at ?? '')
      .filter((at) => at <= pull.merged_at)
      .toSorted();
    const human =
      isPerson(pull.merged_by) ||
      timeline.some(
        (event) =>
          humanEvents.has(event.event ?? '') && (isPerson(event.actor) || isPerson(event.user)),
      );
    const lastGreenAt = green.at(-1);
    const markedStep = timeline
      .filter(
        (event) =>
          event.event === 'commented' && (!isPerson(event.user) || event.user?.login === ciLogin),
      )
      .map((event) => Pulls.enabledMarker.exec(event.body ?? '')?.[1])
      .findLast(Boolean);
    return {
      number,
      headSha: pull.head.sha,
      title: pull.title,
      createdAt: pull.created_at,
      mergedAt: pull.merged_at,
      humanAction: human,
      ...(lastGreenAt === undefined ? {} : { lastGreenAt }),
      commitMessages: commits.map((commit) => commit.message),
      body: pull.body ?? '',
      commits,
      ...(firstReviewAt === undefined ? {} : { firstReviewAt }),
      ...(started === undefined ? {} : { inProgressAt: started }),
      headRef: pull.head.ref,
      author: {
        login: pull.user?.login ?? '',
        bot: pull.user?.type === 'Bot' || (pull.user?.login ?? '').endsWith('[bot]'),
      },
      labels: pull.labels.map((label) => label.name),
      mergeSha: pull.merge_commit_sha ?? '',
      numstat: files
        .map((file) => `${file.additions}\t${file.deletions}\t${file.filename}`)
        .join('\n'),
      // Only a bot's marker counts, as for the dry-run comments.
      ...(markedStep === undefined ? {} : { markedStep }),
    };
  }

  return {
    /** The default branch and its required status checks, from rulesets and branch protection. */
    async branch() {
      const { default_branch: name } = await get<{ default_branch: string }>(`repos/${repo}`);
      const rules = await get<
        { parameters?: { required_status_checks?: { context: string }[] } }[]
      >(`repos/${repo}/rules/branches/${name}`);
      const required = new Set(
        rules.flatMap(
          (rule) => rule.parameters?.required_status_checks?.map((check) => check.context) ?? [],
        ),
      );
      const classic = await gh(['api', `repos/${repo}/branches/${name}/protection`]);
      if (classic.ok) {
        const body = JSON.parse(classic.out) as {
          required_status_checks?: { contexts?: string[] };
        };
        for (const context of body.required_status_checks?.contexts ?? []) {
          required.add(context);
        }
      }
      return { name, required: [...required] };
    },

    /**
     * How many minutes before `now` the oldest first-parent commit of
     * `branch` that `verified` lacks landed: 0 when `verified` is at the tip.
     * It reads the Sprig promoter's verified branch, and fails when the
     * branch does not exist.
     */
    async verifiedLag(branch: string, verified: string, now: Date) {
      const { sha: tip } = await get<{ sha: string }>(`repos/${repo}/commits/${branch}`);
      const compare = await get<{
        commits: (ApiCommit & { commit: { committer: { date: string } } })[];
      }>(`repos/${repo}/compare/${verified}...${tip}`);
      const bySha = new Map(compare.commits.map((commit) => [commit.sha, commit]));
      let oldest: (typeof compare.commits)[number] | undefined;
      for (let next = bySha.get(tip); next; next = bySha.get(next.parents[0]?.sha ?? '')) {
        oldest = next;
      }
      return oldest
        ? Math.max(
            0,
            Math.round((now.getTime() - Date.parse(oldest.commit.committer.date)) / 60_000),
          )
        : 0;
    },

    /** The open issues with `label`, without pull requests. */
    async openIssues(label: string) {
      const items = await list<{
        number: number;
        title: string;
        html_url: string;
        pull_request?: unknown;
      }>(`repos/${repo}/issues?labels=${encodeURIComponent(label)}&state=open`);
      return items
        .filter((item) => !item.pull_request)
        .map((item) => ({ number: item.number, title: item.title, url: item.html_url }));
    },

    /** The numbers of the pull requests merged on or after `since`, a date. */
    async mergedNumbers(since: string) {
      const query = encodeURIComponent(`repo:${repo} is:pr is:merged merged:>=${since}`);
      const items = await list<{ number: number }>(`search/issues?q=${query}`, 'items');
      return items.map((item) => item.number);
    },

    mergedPulls(numbers: number[]) {
      return Promise.all(numbers.map((number) => limit(() => mergedPull(number))));
    },

    /**
     * The first-parent commits of `branch` since `since`, oldest first, with
     * their check runs. The list starts with the last commit before the window,
     * whose message is left empty.
     */
    async mainCommits(branch: string, since: string): Promise<MainCommit[]> {
      const all = await list<ApiCommit>(`repos/${repo}/commits?sha=${branch}&since=${since}`);
      const bySha = new Map(all.map((commit) => [commit.sha, commit]));
      const chain: { sha: string; message: string }[] = [];
      let next: ApiCommit | undefined = all[0];
      while (next) {
        chain.push({ sha: next.sha, message: next.commit.message });
        const parent: string | undefined = next.parents[0]?.sha;
        next = parent ? bySha.get(parent) : undefined;
        if (!next && parent) {
          chain.push({ sha: parent, message: '' });
        }
      }
      const withChecks = await Promise.all(
        chain.map((commit) =>
          limit(async () => {
            const runs = await checkRuns(commit.sha, 'all');
            const checks = runs.map((run): CheckRun => ({
              name: run.name,
              status: run.status,
              conclusion: run.conclusion,
              completedAt: run.completed_at,
            }));
            return { ...commit, checks };
          }),
        ),
      );
      return withChecks.toReversed();
    },

    /**
     * The dry-run verdicts commented on or after `since`, an ISO time. With an
     * `owner`, only the owner's reactions count as grades, and those of each
     * grading bot. The retired Grade verdicts workflow named that bot, the login
     * of its app token, in its `Graded on the owner's instruction` reply. Only a reply
     * that a bot posted counts. Without an owner, no reaction counts.
     */
    async dryRunVerdicts(since: string, owner?: string | null): Promise<DryRunVerdict[]> {
      const comments = await list<{
        id: number;
        html_url: string;
        body?: string;
        created_at: string;
        issue_url: string;
        user?: Account;
        reactions?: globalThis.Record<string, number>;
      }>(`repos/${repo}/issues/comments?since=${encodeURIComponent(since)}`);
      const verdicts = comments.filter(
        (comment) => comment.body?.startsWith(dryRunMarker) && comment.created_at >= since,
      );
      const graders = new Set(
        comments
          .filter(
            (comment) => comment.user?.type === 'Bot' && comment.body?.startsWith(gradedReply),
          )
          .map((comment) => graderMarker.exec(comment.body ?? '')?.[1])
          .filter(Boolean),
      );
      return Promise.all(
        verdicts.map((comment) =>
          limit(async () => {
            // With no owner, no reaction is a grade, so nobody else moves the streak.
            let thumbsUp = 0;
            let thumbsDown = 0;
            if (owner) {
              const reactions = await list<{ content: string; user: Account }>(
                `repos/${repo}/issues/comments/${comment.id}/reactions`,
              );
              const graded = reactions.filter(
                (reaction) => reaction.user?.login === owner || graders.has(reaction.user?.login),
              );
              thumbsUp = graded.filter((reaction) => reaction.content === '+1').length;
              thumbsDown = graded.filter((reaction) => reaction.content === '-1').length;
            }
            const body = comment.body ?? '';
            return {
              commentId: comment.id,
              url: comment.html_url,
              pull: Number(comment.issue_url.split('/').at(-1)),
              createdAt: comment.created_at,
              wouldMerge: !body.includes('would not auto-merge'),
              reasons: Compute.verdictReasons(body),
              thumbsUp,
              thumbsDown,
            };
          }),
        ),
      );
    },

    ciRuns,
  };
}
