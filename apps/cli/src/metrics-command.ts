import path from 'node:path';
import { parseArgs } from 'node:util';

import { loadClutchConfig } from '@/clutch-config/load';
import type { ClutchConfig } from '@/clutch-config/schema';
import { commandResult } from '@/command-result';
import * as Remote from '@/doctor/remote';
import type { Gh } from '@/doctor/remote';
import * as Git from '@/git';
import * as Parse from '@/issues/parse';
import * as Owner from '@/metrics/owner';
import * as Report from '@/metrics/report';
import * as BranchPrefix from '@/worktree/branch-prefix';

/** `14d`, or a number of days. */
function windowDays(since: string) {
  const days = Number(/^(\d+)d?$/u.exec(since)?.[1]);
  if (!Number.isInteger(days) || days < 1) {
    throw new Error(`--since takes a number of days, such as 14d. Got ${since}.`);
  }
  return days;
}

/** The checkout's issues, or nothing for a repository without `.clutch/issues`. */
async function localIssues(root: string) {
  try {
    const { issues } = await Parse.readIssues(root);
    return issues;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return;
    }
    throw error;
  }
}

/** Local source and reporting settings apply only to the checkout's own repository. */
async function localSettings(root: string, local: boolean, config: ClutchConfig | undefined) {
  const issues = local ? await localIssues(root) : undefined;
  const branchPrefix = BranchPrefix.configuredBranchPrefix(config);
  return {
    ...(issues === undefined ? {} : { issues }),
    ...(branchPrefix === undefined ? {} : { branchPrefix }),
    ...(config?.pr_size?.exclude === undefined ? {} : { sizeExclude: config.pr_size.exclude }),
  };
}

async function run(args: string[], cwd: string, gh: Gh) {
  const { values } = parseArgs({
    args,
    options: {
      root: { type: 'string' },
      since: { type: 'string', default: '14d' },
      repo: { type: 'string' },
      json: { type: 'boolean' },
      verdicts: { type: 'boolean' },
      owner: { type: 'string' },
    },
  });
  const folder = path.resolve(cwd, values.root ?? '.');
  const top = await Git.git(folder, 'rev-parse', '--show-toplevel');
  const root = top.ok ? top.out : folder;
  const origin = await Remote.originRepo(root);
  const repo = values.repo ?? origin;
  if (!repo) {
    throw new Error('No GitHub origin remote. Pass --repo OWNER/NAME.');
  }
  // The checkout's own settings apply only to its own repository.
  const local = repo === origin;
  const loaded = local ? await loadClutchConfig(root) : undefined;
  const config = loaded?.kind === 'loaded' ? loaded.config : undefined;
  const days = windowDays(values.since);
  const owner = await Owner.verdictOwner(root, values.owner);
  if (values.verdicts) {
    const verdicts = await Report.verdictReport({ gh, repo, days, now: new Date(), owner });
    console.log(values.json ? JSON.stringify(verdicts) : Report.renderVerdicts(verdicts));
    return 0;
  }
  const report = await Report.metricsReport({
    gh,
    repo,
    days,
    now: new Date(),
    owner,
    ...(await localSettings(root, local, config)),
  });
  console.log(values.json ? JSON.stringify(report) : Report.renderMetrics(report));
  return 0;
}

/** `clutch metrics`: flow numbers for a repository, from `gh api` GET requests. */
export function metricsCommand(
  args: string[],
  cwd: string,
  gh: Gh = Remote.runGh,
): Promise<number> {
  return commandResult(() => run(args, cwd, gh), args.includes('--json'));
}
