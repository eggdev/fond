import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as FakeRun from '@tools/github/fake-run';
import type { Result, Run } from '@tools/github/stack';
import type { Released } from '@tools/release/publish';
import type { Context } from '@tools/sprig/context';

/**
 * A test world for the promoter: a bare remote, a checkout that lands
 * changes on its main, and the clone that the promoter runs from. Git runs
 * for real. `gh`, local CI, the release, the deploy and the owner are fakes,
 * and GitHub's commit statuses live in memory.
 */

/** A commit status of `login`, or with `app`, a check run of that app. */
type Posted = {
  context: string;
  state: string;
  description: string;
  login: string;
  at: string;
  app?: string;
};

/** The login of local CI in these tests. */
const ci = 'eggdev';

const sprigYaml = 'sprig:\n  land: medium\n  verified: verified\n';

function spawn(command: string[], cwd?: string): Result {
  const child = Bun.spawnSync(command, { ...(cwd ? { cwd } : {}), stdout: 'pipe', stderr: 'pipe' });
  return { ok: child.exitCode === 0, out: child.stdout.toString(), err: child.stderr.toString() };
}

function git(cwd: string, ...args: string[]) {
  const result = spawn(['git', '-C', cwd, ...args]);
  if (!result.ok) {
    throw new Error(`git ${args.join(' ')}: ${result.err}`);
  }
  return result.out.trim();
}

function identity(cwd: string) {
  git(cwd, 'config', 'user.email', 'agent@example.com');
  git(cwd, 'config', 'user.name', 'Agent');
  git(cwd, 'config', 'commit.gpgsign', 'false');
}

export async function world(options: { required?: string[]; yaml?: string } = {}) {
  const required = options.required ?? ['validate'];
  const base = await mkdtemp(path.join(tmpdir(), 'sprig-'));
  const remote = path.join(base, 'remote.git');
  const dev = path.join(base, 'dev');
  const clone = path.join(base, 'clone');
  git(base, 'init', '--quiet', '--bare', '--initial-branch=main', remote);
  git(base, 'clone', '--quiet', remote, dev);
  identity(dev);
  await writeFile(
    path.join(dev, 'package.json'),
    '{\n  "name": "shop",\n  "version": "1.0.0"\n}\n',
  );
  await writeFile(path.join(dev, 'clutch.yaml'), options.yaml ?? sprigYaml);
  await writeFile(path.join(dev, 'app.txt'), 'one\ntwo\nthree\n');
  await writeFile(path.join(dev, 'CHANGELOG.md'), '# Changelog\n');
  git(dev, 'add', '--all');
  git(dev, 'commit', '--quiet', '-m', 'feat: start');
  git(dev, 'push', '--quiet', 'origin', 'HEAD:main');
  git(base, 'clone', '--quiet', remote, clone);
  identity(clone);

  let second = 0;
  const statuses = new Map<string, Posted[]>();
  /** Posts a commit status, as local CI or as `login`. Each post is one second newer. */
  const post = (sha: string, context: string, state: string, more: Partial<Posted> = {}) => {
    second += 1;
    const at = new Date(Date.UTC(2026, 11, 9, 0, 0, second)).toISOString();
    const list = statuses.get(sha) ?? [];
    list.push({ context, state, description: '', login: ci, at, ...more });
    statuses.set(sha, list);
  };
  const green = (sha: string, jobs = required) => {
    for (const job of jobs) {
      post(sha, job, 'success');
    }
  };
  const red = (sha: string, job = required[0] ?? 'validate') => post(sha, job, 'failure');

  const calls: string[] = [];
  const asked: string[] = [];
  const tests: string[] = [];
  const releases: string[] = [];
  const deploys: string[] = [];
  const lines: string[] = [];
  let released: Released['outcome'] = 'nothing';

  /** GitHub's answer to the promoter's query: the latest status of each context and check run of each name. */
  const graphql = (query: string) => {
    const repository: Record<string, unknown> = {};
    for (const [index, sha] of [...query.matchAll(/object\(oid: "(\w+)"\)/gu)]
      .map((match) => match[1] ?? '')
      .entries()) {
      const latest = new Map<string, Posted>();
      for (const status of statuses.get(sha) ?? []) {
        latest.set(`${status.app ? 'run' : 'status'} ${status.context}`, status);
      }
      const nodes = [...latest.values()].map((posted) =>
        posted.app
          ? {
              __typename: 'CheckRun',
              name: posted.context,
              status: posted.state === 'pending' ? 'IN_PROGRESS' : 'COMPLETED',
              conclusion: posted.state === 'pending' ? null : posted.state.toUpperCase(),
              startedAt: posted.at,
              completedAt: posted.state === 'pending' ? null : posted.at,
              checkSuite: { app: { slug: posted.app } },
            }
          : {
              __typename: 'StatusContext',
              context: posted.context,
              state: posted.state.toUpperCase(),
              createdAt: posted.at,
              creator: { login: posted.login },
            },
      );
      repository[`c${index}`] = {
        statusCheckRollup: nodes.length === 0 ? null : { contexts: { nodes } },
      };
    }
    return JSON.stringify({ data: { repository } });
  };

  const run: Run = (command) => {
    const line = command.join(' ');
    if (command[0] === 'git') {
      return Promise.resolve(spawn(command));
    }
    calls.push(line);
    if (line.startsWith('gh api graphql')) {
      return Promise.resolve({ ok: true, out: graphql(command.at(-1) ?? ''), err: '' });
    }
    if (line.startsWith('gh api repos/acme/shop/rules/branches/main')) {
      return Promise.resolve({ ok: true, out: JSON.stringify(required), err: '' });
    }
    if (line.startsWith('gh issue create')) {
      return Promise.resolve({ ok: true, out: 'https://github.com/acme/shop/issues/7\n', err: '' });
    }
    if (line.startsWith('bun tools/clutch.ts risk')) {
      return Promise.resolve({
        ok: true,
        out: '{"files":[{"path":"app.txt","tier":"medium","pattern":"**"}]}',
        err: '',
      });
    }
    return Promise.resolve({ ok: true, out: '', err: '' });
  };

  const clock = FakeRun.fakeClock();
  const context: Context = {
    run,
    root: clone,
    repo: 'acme/shop',
    trunk: 'main',
    login: ci,
    clock,
    log: (text) => lines.push(text),
    localCi: (sha, jobs) => {
      tests.push(`${sha.slice(0, 7)} ${jobs.join(' ')}`);
      return Promise.resolve({ ok: true, out: '', err: '' });
    },
    release: (sha) => {
      releases.push(sha);
      const outcomes: Record<Released['outcome'], Released> = {
        released: { outcome: 'released', version: '1.0.1', notes: '' },
        raced: { outcome: 'raced', message: 'main moved' },
        tracker: { outcome: 'tracker' },
        nothing: { outcome: 'nothing' },
      };
      return Promise.resolve(outcomes[released]);
    },
    deploy: (sha) => {
      deploys.push(sha);
      return Promise.resolve(0);
    },
    ask: (title) => {
      if (!asked.includes(title)) {
        asked.push(title);
      }
      return Promise.resolve();
    },
  };

  /** Commits `files` on the checkout and pushes it to main. Returns the commit. */
  const push = async (message: string, files: Record<string, string>) => {
    for (const [file, text] of Object.entries(files)) {
      await writeFile(path.join(dev, file), text);
    }
    git(dev, 'add', '--all');
    git(dev, 'commit', '--quiet', '-m', message);
    git(dev, 'push', '--quiet', 'origin', 'HEAD:main');
    return git(dev, 'rev-parse', 'HEAD');
  };

  /** Merges branch `name` with `files` into main with merge commit `message`. Returns the merge. */
  const merge = async (name: string, message: string, files: Record<string, string>) => {
    git(dev, 'switch', '--quiet', '-c', name);
    for (const [file, text] of Object.entries(files)) {
      await writeFile(path.join(dev, file), text);
    }
    git(dev, 'add', '--all');
    git(dev, 'commit', '--quiet', '-m', `feat: ${name}`);
    git(dev, 'switch', '--quiet', 'main');
    git(dev, 'merge', '--quiet', '--no-ff', '-m', message, name);
    git(dev, 'push', '--quiet', 'origin', 'HEAD:main');
    return git(dev, 'rev-parse', 'HEAD');
  };

  let lands = 0;
  return {
    base,
    remote,
    dev,
    clone,
    context,
    clock,
    calls,
    asked,
    tests,
    releases,
    deploys,
    lines,
    post,
    green,
    red,
    git,
    push,
    merge,
    /** Lands `files` from a branch, as `pr land` does, with its trailers. */
    land: (files: Record<string, string> = {}, name = `clutch/change-${(lands += 1)}`) =>
      merge(name, `Land ${name}\n\nSprig-Land: ${name}\nRisk: low\nIssue: CL-${lands}`, {
        [`${name.replaceAll('/', '-')}.txt`]: name,
        ...files,
      }),
    /** Merges pull request `number`, as GitHub's merge commit names it. */
    pull: (number: number, files: Record<string, string> = {}) =>
      merge(
        `pr-${number}`,
        `Merge pull request #${number} from eggdev/pr-${number}\n\nfeat: change ${number}`,
        { [`pr-${number}.txt`]: String(number), ...files },
      ),
    /** The release commit that tools/release/publish.ts pushes. */
    release: (version: string, extra: Record<string, string> = {}) =>
      push(`chore(release): v${version}`, {
        'package.json': `{\n  "name": "shop",\n  "version": "${version}"\n}\n`,
        'CHANGELOG.md': `# Changelog\n\n## ${version}\n`,
        ...extra,
      }),
    /** Sets what the fake release returns. */
    releaseOutcome: (outcome: Released['outcome']) => {
      released = outcome;
    },
    tip: () => git(dev, 'rev-parse', 'HEAD'),
    verified: () =>
      spawn(['git', '-C', clone, 'ls-remote', '--heads', 'origin', 'verified']).out.split(
        /\s/u,
      )[0] ?? '',
    /** Moves the verified branch on the remote, as the promoter would have. */
    setVerified: (sha: string) =>
      git(dev, 'push', '--quiet', '--force', 'origin', `${sha}:refs/heads/verified`),
    main: () => git(clone, 'ls-remote', 'origin', 'refs/heads/main').split(/\s/u)[0] ?? '',
    cleanup: () => rm(base, { recursive: true, force: true }),
  };
}

export type World = Awaited<ReturnType<typeof world>>;
