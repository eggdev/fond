import { expect } from 'bun:test';

import * as AutoMerge from '@tools/github/auto-merge';
import type { Config, Facts } from '@tools/github/auto-merge-rules';
import type { Result, Run } from '@tools/github/stack';

/** The fixtures of the auto-merge tests: a green agent PR on a green main, and a runner that answers its `gh` calls. */

export const head = 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2';
export const agent = { login: 'eggdev', is_bot: false };
export const app = { login: 'app/renovate', is_bot: true };

export const facts = (fields: Partial<Facts> = {}, pr: Partial<Facts['pr']> = {}): Facts => ({
  pr: {
    state: 'OPEN',
    isDraft: false,
    baseRefName: 'main',
    headRefName: 'clutch/cl-123-docs',
    headRefOid: head,
    author: agent,
    ...pr,
  },
  defaultBranch: 'main',
  tier: 'low',
  checks: { validate: 'success' },
  native: {},
  weakerJourneys: [],
  breaks: [],
  major: [],
  botProblems: [],
  mainRed: [],
  ownerApproved: false,
  ...fields,
});

/** The default branch's guardrail list, as `git show` gives it to the judge. */
const guardrails = await Bun.file(`${import.meta.dir}/../guardrail-files.json`).text();

/** The login that local CI posts statuses with, as `gh api user` gives it. */
export const ciUser = 'eggdev';

/** Commit statuses of the head, as local CI posts them: a failed validate, then a newer one with `state`. */
const statuses = (state: string, creator = ciUser) =>
  [
    { id: 1, context: 'validate', state: 'failure', creator },
    { id: 2, context: 'validate', state, creator },
  ]
    .map((line) => JSON.stringify(line))
    .join('\n');

/** A fake runner for a green, low-risk agent PR on a green main. `answers` override by prefix. */
export function fake(
  answers: [string, Partial<Result> | Partial<Result>[]][] = [],
  pr: Partial<Facts['pr']> = {},
) {
  const calls: string[] = [];
  const used = new Map<string, number>();
  const defaults: [string, Partial<Result>][] = [
    ['gh repo view --json nameWithOwner', { out: 'eggdev/clutch\n' }],
    ['gh repo view --json defaultBranchRef', { out: 'main\n' }],
    ['gh pr view', { out: JSON.stringify(facts({}, pr).pr) }],
    ['gh api repos/eggdev/clutch/rules/branches/main', { out: '["validate"]' }],
    ['gh api repos/eggdev/clutch/commits/main --jq .sha', { out: 'mainsha\n' }],
    ['gh api repos/eggdev/clutch/pulls/7 --jq .title', { out: 'fix: a small change\n' }],
    ['gh api user --jq .login', { out: `${ciUser}\n` }],
    ['git show origin/main:tools/guardrail-files.json', { out: guardrails }],
    ['gh api --paginate repos/eggdev/clutch/commits/', { out: statuses('success') }],
    ['gh pr list --state merged', { out: '[]' }],
    ['gh api --paginate repos/eggdev/clutch/pulls/7/reviews', { out: '' }],
    ['bun tools/clutch.ts risk', { out: '{"tier":"low"}' }],
    ['gh api --paginate repos/eggdev/clutch/issues/7/comments', { out: 'LGTM\n' }],
    [
      'gh api --paginate repos/eggdev/clutch/pulls/7/files',
      { out: JSON.stringify({ filename: 'bun.lock', patch: '-a\n+b' }) },
    ],
  ];
  const run: Run = (command) => {
    const line = command.join(' ');
    calls.push(line);
    const found = [...answers, ...defaults].find(([prefix]) => line.startsWith(prefix));
    // A list of answers is used in turn, and its last answer repeats.
    let answer: Partial<Result> | undefined;
    if (found) {
      const [prefix, value] = found;
      const index = used.get(prefix) ?? 0;
      used.set(prefix, index + 1);
      answer = Array.isArray(value) ? value[Math.min(index, value.length - 1)] : value;
    }
    return Promise.resolve({ ok: true, out: '', err: '', ...answer });
  };
  return { run, calls };
}

const target = { pr: '7', head };
export const merges = (calls: string[]) => calls.filter((call) => call.startsWith('gh pr merge'));
export const comments = (calls: string[]) =>
  calls.filter((call) => call.startsWith('gh pr comment'));

export async function decide(gh: ReturnType<typeof fake>, config: Config) {
  const lines: string[] = [];
  const merged = await AutoMerge.judge(gh.run, target, config, (line) => lines.push(line));
  expect(merged).toBe(merges(gh.calls).length > 0);
  return lines;
}
