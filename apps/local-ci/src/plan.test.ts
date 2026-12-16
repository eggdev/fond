import { expect, test } from 'bun:test';

import type { Pull } from '@/plan';
import * as Plan from '@/plan';

const sha = 'a'.repeat(40);
const authors = ['eggdev', 'eggdev-clutch-bot[bot]'];

function pull(login: string, head: Pull['head']['repo'], commit = sha): Pull {
  return {
    number: 7,
    draft: false,
    user: { login },
    head: { sha: commit, repo: head },
    base: { repo: {} },
  };
}

test('only a pull request from the watched repository by an allowed author is trusted', () => {
  const own = { full_name: 'eggdev/clutch', fork: false };
  expect(Plan.distrust('eggdev/clutch', pull('eggdev', own), authors)).toBeNull();
  expect(Plan.distrust('eggdev/clutch', pull('eggdev-clutch-bot[bot]', own), authors)).toBeNull();
  expect(Plan.distrust('eggdev/clutch', pull('mallory', own), authors)).toContain('allowlist');
  const fork = { full_name: 'mallory/clutch', fork: true };
  expect(Plan.distrust('eggdev/clutch', pull('eggdev', fork), authors)).toContain(
    'not in the watched',
  );
  expect(Plan.distrust('eggdev/clutch', pull('eggdev', null), authors)).toContain(
    'not in the watched',
  );
  expect(Plan.distrust('eggdev/clutch', pull('eggdev', own, 'main; rm ~'), authors)).toContain(
    'id',
  );
});

const ci = `
on: { pull_request: {}, push: { branches: [main] } }
env: { SHARED: "\${{ secrets.SHARED_KEY }}" }
jobs:
  validate:
    runs-on: ubuntu-26.04
    timeout-minutes: 30
    steps:
      - uses: actions/checkout@${sha}
      - uses: github/codeql-action/init@${sha}
      - uses: docker://semgrep/semgrep:1
      - run: deploy
        env: { A: "\${{ secrets.NEON_API_KEY }}", B: "\${{ secrets.GITHUB_TOKEN }}", C: "\${{ secrets['OTHER'] }}" }
`;

test('a plan names the workflow file, the secrets, the pinned actions and the timeout of a job', () => {
  const nightly = 'on: schedule\njobs: { validate: { runs-on: other, steps: [] } }';
  const files = { 'a-nightly.yml': nightly, 'b-broken.yml': '{', 'ci.yml': ci };
  expect(Plan.planJob(files, 'validate')).toEqual({
    file: 'ci.yml',
    secrets: ['SHARED_KEY', 'NEON_API_KEY', 'OTHER'],
    actions: [
      { name: `actions-checkout@${sha}`, repo: 'actions/checkout', ref: sha },
      { name: `github-codeql-action-init@${sha}`, repo: 'github/codeql-action', ref: sha },
    ],
    labels: ['ubuntu-26.04'],
    needsDocker: true,
    timeout: 30,
  });
  expect(Plan.planJob({ 'ci.yml': ci }, 'journeys')).toBeNull();
  const plain = `
on: pull_request
jobs:
  validate:
    runs-on: ubuntu-26.04
    steps:
      - uses: actions/checkout@${sha}
      - run: bun run validate --changed
`;
  expect(Plan.planJob({ 'ci.yml': plain }, 'validate')?.needsDocker).toBe(false);
  const withService = `
on: pull_request
jobs:
  db:
    runs-on: ubuntu-26.04
    services:
      pg: { image: postgres:16 }
    steps:
      - run: bun test
`;
  expect(Plan.planJob({ 'ci.yml': withService }, 'db')?.needsDocker).toBe(true);
});

test('the end of a run becomes one commit status', () => {
  const run = { exit: 0, succeeded: true, seconds: 192, minutes: 30 };
  expect(Plan.outcomeOf(run)).toEqual({ state: 'success', description: 'Passed in 3m 12s' });
  expect(Plan.outcomeOf({ ...run, exit: 1, seconds: 9 }).description).toBe('Failed in 9s');
  expect(Plan.outcomeOf({ ...run, succeeded: false }).skipped).toBe(true);
  expect(Plan.outcomeOf({ ...run, exit: 137, stopped: 'timeout' }).description).toContain('30 min');
  expect(Plan.outcomeOf({ ...run, exit: 137, stopped: 'cancelled' }).cancelled).toBe(true);
});

test('a log line never shows a secret value, and a short value hides nothing', () => {
  expect(Plan.redact('it is hunter2-hunter2 ok', ['hunter2-hunter2', '', 'ok'])).toBe(
    'it is *** ok',
  );
});

test('a secrets file keeps an empty value, and the file for act quotes each value', () => {
  const read = Plan.parseEnv('# note\nKEY=abc=def\nNX_TOKEN=\n bad line\n');
  expect(read).toEqual({ KEY: 'abc=def', NX_TOKEN: '' });
  expect(Plan.dotenv({ A: '["x"] $HOME', B: "it's\n$1" })).toBe(
    `A='["x"] $HOME'\nB="it's\\n\\$1"\n`,
  );
});

test('push plans select push workflows and preserve PR-only jobs', () => {
  const files = { 'a-pr.yml': 'on: pull_request\njobs: { validate: { steps: [] } }', 'ci.yml': ci };
  expect(Plan.planJob(files, 'validate', 'push')?.file).toBe('ci.yml');
  expect(
    Plan.planJob({ 'ci.yml': 'on: [push]\njobs: { validate: { steps: [] } }' }, 'validate', 'push'),
  ).not.toBeNull();
  expect(
    Plan.planJob({ 'ci.yml': 'on: push\njobs: { validate: { steps: [] } }' }, 'validate'),
  ).toBeNull();
});
