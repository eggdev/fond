import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as Deploy from '@tools/deploy';
import * as FakeRun from '@tools/github/fake-run';
import type { Result } from '@tools/github/stack';

let root = '';
const configured = 'deploy:\n  command: [bun, ship]\n  url: https://x.test\n';

const answers = (yaml: string): [string, Partial<Result>][] => [
  ['gh repo view --json nameWithOwner', { out: 'acme/shop\n' }],
  ['gh repo view --json defaultBranchRef', { out: 'main\n' }],
  [`git -C ${root} show`, { out: yaml }],
  ['git -C', { out: 'abc1234\n' }],
  ['gh issue list', { out: '[]' }],
  ['gh issue create', { out: 'https://github.com/acme/shop/issues/9\n' }],
];

const statuses = (gh: ReturnType<typeof FakeRun.fake>) =>
  gh.calls
    .filter((c) => c.startsWith('gh api --method POST repos/acme/shop/statuses/'))
    .map((c) => {
      const [, sha] = /statuses\/(\w+)/u.exec(c) ?? [];
      const [, state] = /state=(\w+)/u.exec(c) ?? [];
      return `${sha} ${state}`;
    });

const realState = process.env['XDG_STATE_HOME'];
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'deploy-verify-'));
  process.env['XDG_STATE_HOME'] = path.join(root, 'state');
});
afterEach(async () => {
  if (realState === undefined) {
    delete process.env['XDG_STATE_HOME'];
  } else {
    process.env['XDG_STATE_HOME'] = realState;
  }
  await rm(root, { recursive: true, force: true });
});

test('revision check reads JSON { revision } from /health and polls during rollout', async () => {
  let calls = 0;
  const server = Bun.serve({
    port: 0,
    fetch: () => {
      calls += 1;
      if (calls === 1) {
        return new Response('warming up', { status: 503 });
      }
      if (calls === 2) {
        return Response.json({ status: 'ok', access: 'sign-in', revision: 'old0000' });
      }
      return Response.json({ status: 'ok', access: 'sign-in', revision: 'abc1234' });
    },
  });
  try {
    const yaml = `${configured}  revision: http://127.0.0.1:${server.port}/health\n  waitSeconds: 2\n`;
    const gh = FakeRun.fake(answers(yaml));
    expect(await Deploy.deploy(root, gh.run, 'abc1234', () => {}, { pollMs: 10 })).toBe(0);
    expect(calls).toBe(3);
    expect(statuses(gh)).toEqual(['abc1234 success']);
  } finally {
    await server.stop(true);
  }
});

test('deploy.verify runs with DEPLOY_URL and DEPLOY_SHA, retries once, and gates journeys', async () => {
  const yaml = `${configured}  verify: [bun, scripts/smoke.ts]\n`;
  const envs: (Record<string, string> | undefined)[] = [];
  const base = FakeRun.fake([
    ...answers(yaml),
    ['bun scripts/smoke.ts', [{ ok: false }, { ok: true }]],
  ]);
  const run: Parameters<typeof Deploy.deploy>[1] = (command, options) => {
    if (command[0] === 'bun' && command[1] === 'scripts/smoke.ts') {
      envs.push(options?.env);
    }
    return base.run(command, options);
  };
  const lines: string[] = [];
  expect(await Deploy.deploy(root, run, 'abc1234', (l) => lines.push(l))).toBe(0);
  expect(lines).toContain('Production verify flake: it failed once and passed on the rerun.');
  expect(envs).toEqual([
    { DEPLOY_URL: 'https://x.test', DEPLOY_SHA: 'abc1234' },
    { DEPLOY_URL: 'https://x.test', DEPLOY_SHA: 'abc1234' },
  ]);
  expect(statuses(base)).toEqual(['abc1234 success']);

  const broken = FakeRun.fake([
    ['bun scripts/smoke.ts', { ok: false, err: 'worker down' }],
    ...answers(yaml),
  ]);
  expect(await Deploy.deploy(root, broken.run, 'abc1234', () => {})).toBe(1);
  expect(statuses(broken)).toEqual(['abc1234 failure']);
  expect(broken.calls.some((c) => c.startsWith('bun tools/journeys/run.ts'))).toBe(false);
});

test('standalone verify requires deploy.revision and proves production without deploy.command', async () => {
  const noRevLines: string[] = [];
  const noRev = FakeRun.fake(answers(`${configured}  verify: [bun, scripts/smoke.ts]\n`));
  expect(await Deploy.verify(root, noRev.run, 'abc1234', (l) => noRevLines.push(l))).toBe(1);
  expect(noRevLines.at(-1)).toContain('verify needs `deploy.revision`');
  expect(statuses(noRev)).toEqual([]);

  const server = Bun.serve({
    port: 0,
    fetch: () => Response.json({ status: 'ok', access: 'sign-in', revision: 'abc1234' }),
  });
  try {
    const yaml = `${configured}  revision: http://127.0.0.1:${server.port}/health\n  verify: [bun, scripts/smoke.ts]\n`;
    const gh = FakeRun.fake(answers(yaml));
    expect(await Deploy.verify(root, gh.run, 'abc1234', () => {})).toBe(0);
    expect(gh.calls).not.toContain('bun ship');
    expect(gh.calls).toContain('bun scripts/smoke.ts');
    expect(
      gh.calls.some((c) => c.startsWith('bun tools/journeys/run.ts --production https://x.test')),
    ).toBe(true);
    expect(statuses(gh)).toEqual(['abc1234 success']);
  } finally {
    await server.stop(true);
  }
});
