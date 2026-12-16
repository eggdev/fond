import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as Failures from '@tools/github/failures';
import * as FakeRun from '@tools/github/fake-run';

let root = '';
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'failures-'));
});
afterEach(() => rm(root, { recursive: true, force: true }));

const job = 'https://github.com/acme/shop/actions/runs/11/job/22';

/** The failed steps of a validate job, as `gh run view --log-failed` prints them. */
const failed = [
  'validate\tvalidate\t2026-12-09T10:00:00.1Z ##[group]❌ > nx run clutch:check-changeset',
  'validate\tvalidate\t2026-12-09T10:00:00.2Z Changeset check failed.',
  'validate\tvalidate\t2026-12-09T10:00:00.3Z ##[endgroup]',
  'validate\tvalidate\t2026-12-09T10:00:00.4Z Failed tasks:',
  'validate\tvalidate\t2026-12-09T10:00:00.5Z - clutch:check-changeset',
].join('\n');

test('an Actions log gives the failed step and each failed Nx task with its output', () => {
  expect(Failures.actionsLog(failed)).toMatchObject({
    step: 'validate',
    tasks: [{ name: 'clutch:check-changeset', output: 'Changeset check failed.', observed: false }],
  });
});

test('an Actions log as gh shows it, with each color code as text, still gives the failed task', () => {
  const shown = [
    'validate\tvalidate\t2026-12-09T20:41:28.0361333Z ##[group]❌ ^[[2m> ^[[22m^[[2mnx run^[[22m clutch:test-tools-core',
    'validate\tvalidate\t2026-12-09T20:41:28.0614972Z ^[[0m^[[31m✗^[[0m a test failed',
    'validate\tvalidate\t2026-12-09T20:41:28.0616928Z ##[endgroup]',
    'validate\tvalidate\t2026-12-09T20:41:28.0848994Z ^[[2mFailed tasks:^[[22m',
    'validate\tvalidate\t2026-12-09T20:41:28.0849000Z ^[[2m-^[[22m clutch:test-tools-core',
  ].join('\n');
  expect(Failures.actionsLog(shown).tasks).toEqual([
    { name: 'clutch:test-tools-core', output: '✗ a test failed', observed: false },
  ]);
});

test('a failed Actions check with no local CI log reads its failed steps from GitHub', async () => {
  const gh = FakeRun.fake([
    ['gh run view --repo acme/shop --job 22 --log-failed', { out: failed }],
  ]);
  const found = await Failures.failures([{ name: 'validate', state: 'fail', url: job }], {
    repo: 'acme/shop',
    sha: 'a'.repeat(40),
    root,
    run: gh.run,
  });
  expect(found).toMatchObject([
    { check: 'validate', log: job, step: 'validate', tasks: [{ name: 'clutch:check-changeset' }] },
  ]);
});

test('a GitHub that gives no log, or a local CI check, says where to read it', async () => {
  const gh = FakeRun.fake([['gh run view', { ok: false, err: 'HTTP 404: Not Found' }]]);
  const where = { repo: 'acme/shop', sha: 'a'.repeat(40), root, run: gh.run };
  const [actions, local] = await Failures.failures(
    [
      { name: 'validate', state: 'fail', url: job },
      { name: 'sast', state: 'fail', url: '' },
    ],
    where,
  );
  expect(actions?.tail).toBe(`GitHub has no failed-step log for ${job}: HTTP 404: Not Found`);
  expect(local?.tail).toContain('No local CI log on this machine');
});
