import type { Clock } from '@tools/github/github';
import type { AfterMerge } from '@tools/github/merge';
import type { Result, Run } from '@tools/github/stack';
import * as Status from '@tools/github/status';
import type { Released } from '@tools/release/publish';

/**
 * A fake runner for `gh` and `git`. Each answer matches a command by prefix,
 * the first match wins, and a list of answers is used in turn. Calls are kept.
 */
export function fake(answers: [string, Partial<Result> | Partial<Result>[]][]) {
  const calls: string[] = [];
  const used = new Map<string, number>();
  const run: Run = (command) => {
    const line = command.join(' ');
    calls.push(line);
    const found = answers.find(([prefix]) => line.startsWith(prefix));
    let answer: Partial<Result> = {};
    if (found) {
      const [prefix, value] = found;
      const index = used.get(prefix) ?? 0;
      used.set(prefix, index + 1);
      answer = Array.isArray(value) ? (value[Math.min(index, value.length - 1)] ?? {}) : value;
    } else if (line.endsWith(' --jq .title')) {
      // A PR's title, unless the test names one: a plain title, so no test is a major change by accident.
      answer = { out: 'fix: a small change\n' };
    }
    return Promise.resolve({ ok: true, out: '', err: '', ...answer });
  };
  return { run, calls };
}

/** Screens section as emitted by the web capture, with one appearance mode. */
export function fakeScreens(head: string) {
  const revision = 'e'.repeat(40);
  const prefix = `https://github.com/acme/shop/raw/${revision}/${head.slice(0, 12)}/notes/home`;
  return [
    '## Screens',
    '',
    `<!-- clutch-screens head=${head} evidence=${revision} -->`,
    `![phone](${prefix}-mobile-light.png)`,
    `![desktop](${prefix}-desktop-light.png)`,
  ].join('\n');
}

/** A clock that moves forward on each sleep and never waits. */
export function fakeClock(): Clock & { slept: number } {
  const clock = {
    slept: 0,
    now: () => clock.slept,
    sleep: (ms: number) => {
      clock.slept += ms;
      return Promise.resolve();
    },
  };
  return clock;
}

export const noWrite = () => Promise.resolve();

/**
 * The release and the deploy after `pr merge`, recorded in order. Each says
 * what `outcome` and `code` give, or throws `throws`.
 */
export function fakeShip(
  options: {
    outcome?: Released['outcome'];
    code?: number;
    throws?: 'release' | 'deploy';
  } = {},
) {
  const calls: string[] = [];
  const after: AfterMerge = {
    release: () => {
      calls.push('release');
      if (options.throws === 'release') {
        return Promise.reject(new Error('the release push failed'));
      }
      const outcome = options.outcome ?? 'nothing';
      console.log(`release: ${outcome}`);
      const released: Record<Released['outcome'], Released> = {
        released: { outcome: 'released', version: '1.2.0', notes: '' },
        raced: { outcome: 'raced', message: 'main moved' },
        tracker: { outcome: 'tracker' },
        nothing: { outcome: 'nothing' },
      };
      return Promise.resolve(released[outcome]);
    },
    deploy: (sha) => {
      calls.push(`deploy ${sha}`);
      if (options.throws === 'deploy') {
        return Promise.reject(new Error('the deploy lock is held'));
      }
      console.log(`deploy: ${options.code ?? 0}`);
      return Promise.resolve(options.code ?? 0);
    },
  };
  return { after, calls };
}
export const trunk: [string, Partial<Result>] = ['gh repo view', { out: 'main\n' }];

/** The login that local CI posts with in these tests. */
const ciUser = 'eggdev';

/** The link of comment `index` of PR `number`, as `commentsOf` lists it. */
const commentUrl = (number: string, index: number) =>
  `https://github.com/acme/shop/pull/${number}#issuecomment-${index}`;

/** The comments of PR `number` with `bodies`, as the issues comments API lists them. */
export const commentsOf = (number: string, ...bodies: string[]): [string, Partial<Result>] => [
  `gh api --paginate repos/{owner}/{repo}/issues/${number}/comments`,
  {
    out: bodies
      .map((body, index) =>
        JSON.stringify({ id: index + 1, url: commentUrl(number, index + 1), body, login: ciUser }),
      )
      .join('\n'),
  },
];

/** A review as `merge` and `status` read it from the pulls reviews API. */
export type Reviewed = { login: string; state: string; commit: string };

/** The reviews on PR `number`, oldest first. */
export const reviewsOf = (number: string, ...reviews: Reviewed[]): [string, Partial<Result>] => [
  `gh api --paginate repos/{owner}/{repo}/pulls/${number}/reviews`,
  { out: reviews.map((review) => JSON.stringify(review)).join('\n') },
];

/** The owner's login, from clutch.yaml or CODEOWNERS, so the tests follow the repository. */
export async function repoOwner() {
  const login = await Status.ownerLogin();
  if (!login) {
    throw new Error('This repository names no owner to test against.');
  }
  return login;
}
