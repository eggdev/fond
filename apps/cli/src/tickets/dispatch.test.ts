import { expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { defined } from '@/testing/defined';
import * as TicketProject from '@/testing/ticket-project';

/**
 * Each test runs the CLI in several processes. On a loaded 4-core runner, such
 * as a GitHub-hosted one during a full validate, that passes bun's 5 s default.
 */
const spawnBudget = 30_000;

const triageOwn =
  '  - { id: triage, thread: own, provider: codex, model: gpt-6-luna, prompt: Triage. }\n';

test(
  'tickets add suppresses T3 warnings on stdout and a second dispatch starts no duplicate',
  async () => {
    await using shop = await TicketProject.project(
      TicketProject.phaseFile('{ threads: 6, device: 2 }', triageOwn),
    );
    const added = await shop.tickets(['add', 'Fix the login', '--description', 'It breaks.']);
    expect(added.code).toBe(0);
    expect(TicketProject.status(added, 'triage')).toMatchObject({
      status: 'in_progress',
      thread: 'thread-1',
    });
    const calls = await shop.calls();
    expect(calls).toHaveLength(1);
    expect(defined(calls[0]).slice(0, 11)).toEqual([
      'thread',
      'start',
      '--json',
      '--log-level',
      'error',
      '--title',
      'SH-1000 triage: Fix the login',
      '--provider',
      'codex',
      '--model',
      'gpt-6-luna',
    ]);
    expect(defined(calls[0]).at(-1)).toContain('clutch tickets phase SH-1000 triage done');
    expect(await shop.tickets(['dispatch'])).toMatchObject({ code: 0, json: { dispatch: [] } });
    expect(await shop.calls()).toHaveLength(1);
  },
  spawnBudget,
);

test(
  'with limits.threads 1, the second work phase starts after the first ticket is done',
  async () => {
    const build = '  - { id: build, thread: work, prompt: Build., skills: [deliver] }\n';
    await using shop = await TicketProject.project(
      TicketProject.phaseFile('{ threads: 1, device: 2 }', build),
    );
    const first = await TicketProject.routed(shop, 'First', 'build');
    expect(TicketProject.status(first.done, 'build')).toMatchObject({
      status: 'in_progress',
      thread: 'thread-1',
    });
    expect(first.done.json.ticket.links).toEqual([
      { kind: 'branch', value: 'shop/sh-1000-first' },
      { kind: 'worktree', value: shop.root },
    ]);
    const calls = await shop.calls();
    expect(calls[0]).toContain('--worktree');
    expect(defined(calls[0]).slice(-4, -1)).toEqual(['--branch', 'shop/sh-1000-first', shop.root]);
    expect(calls[1]).toEqual(['thread', 'show', '--json', '--log-level', 'error', 'thread-1']);

    const second = await TicketProject.routed(shop, 'Second', 'build');
    expect(TicketProject.status(second.done, 'build')?.status).toBe('ready');
    expect(second.done.json.dispatch).toMatchObject([
      { kind: 'skip', reason: 'limits.threads is 1.' },
    ]);

    const done = await shop.tickets(['phase', first.id, 'build', 'done']);
    expect(done.json.dispatch).toMatchObject([{ kind: 'start' }]);
    const shown = await shop.tickets(['show', second.id]);
    expect(TicketProject.status(shown, 'build')?.status).toBe('in_progress');
    // Triage has no entry, so each release logs a skip for it too.
    const log = await shop.log();
    expect(log.map((line) => `${line['ticket']} ${line['phase']} ${line['kind']}`)).toEqual([
      'SH-1000 triage skip',
      'SH-1000 build start',
      'SH-1001 triage skip',
      'SH-1001 build skip',
      'SH-1001 build start',
    ]);
  },
  spawnBudget,
);

test(
  'a successful start without a usable thread id blocks automatic retries',
  async () => {
    await using shop = await TicketProject.project(
      TicketProject.phaseFile('{ threads: 6, device: 2 }', triageOwn),
    );
    const replies = [
      '[warning]\n{"threadId":"thread-1"}',
      '{}',
      '{"threadId":" "}',
      '{"threadId":42}',
    ];
    for (const reply of replies) {
      const added = await shop.tickets(['add', 'Fix', '--description', 'x'], {
        FAKE_T3_START: reply,
      });
      const phase = TicketProject.status(added, 'triage');
      expect(phase).toMatchObject({ status: 'blocked', thread: null });
      expect(phase?.blockedReason).toContain('threadId');
    }
    expect(await shop.tickets(['dispatch'])).toMatchObject({ code: 0, json: { dispatch: [] } });
    expect(await shop.calls()).toHaveLength(replies.length);
  },
  spawnBudget,
);

test(
  'a phase completed while T3 starts stays done',
  async () => {
    await using shop = await TicketProject.project(
      TicketProject.phaseFile('{ threads: 6, device: 2 }', triageOwn),
    );
    const added = await shop.tickets(['add', 'Fix', '--description', 'x'], { FAKE_T3_FINISH: '1' });
    expect(TicketProject.status(added, 'triage')?.status).toBe('done');
    expect(await shop.tickets(['dispatch'])).toMatchObject({ code: 0, json: { dispatch: [] } });
    expect(await shop.calls()).toHaveLength(1);
  },
  spawnBudget,
);

test(
  'with limits.device 2, a third phase that needs a device stays ready',
  async () => {
    const triage = '  - { id: triage, thread: own, prompt: Triage., needs: [device] }\n';
    await using shop = await TicketProject.project(
      TicketProject.phaseFile('{ threads: 6, device: 2 }', triage),
    );
    for (const title of ['One', 'Two']) {
      const added = await shop.tickets(['add', title, '--description', 'x']);
      expect(TicketProject.status(added, 'triage')?.status).toBe('in_progress');
    }
    const third = await shop.tickets(['add', 'Three', '--description', 'x']);
    expect(TicketProject.status(third, 'triage')?.status).toBe('ready');
    expect(third.json.dispatch).toMatchObject([{ kind: 'skip', reason: 'limits.device is 2.' }]);
    expect(await shop.calls()).toHaveLength(2);
  },
  spawnBudget,
);

test(
  'the second work phase sends its prompt to the work thread, and a status prompt follows the status',
  async () => {
    const phases = [
      '  - { id: build, thread: work, prompt: Build., check: "true" }',
      '  - id: review',
      '    thread: work',
      '    prompt: Review.',
      '    statuses: { blocked: { prompt: Ask the owner. } }',
      '',
    ].join('\n');
    await using shop = await TicketProject.project(
      TicketProject.phaseFile('{ threads: 6, device: 2 }', phases),
    );
    const { id } = await TicketProject.routed(shop, 'Fix', 'build,review');
    const built = await shop.tickets(['phase', id, 'build', 'done']);
    expect(built.code).toBe(0);
    const blocked = await shop.tickets(['phase', id, 'review', 'blocked', '--reason', 'Which?']);
    expect(TicketProject.status(blocked, 'review')).toMatchObject({
      status: 'blocked',
      thread: 'thread-1',
    });
    const calls = await shop.calls();
    expect(calls.map((call) => call.slice(0, 3))).toEqual([
      ['thread', 'start', '--json'],
      ['thread', 'show', '--json'],
      ['thread', 'send', 'thread-1'],
      ['thread', 'send', 'thread-1'],
    ]);
    expect(defined(calls[2]).at(-1)).toStartWith('Review.');
    expect(defined(calls[3]).at(-1)).toStartWith('Ask the owner.');
  },
  spawnBudget,
);

test(
  'done exits 1 and keeps the status when the check fails or the owner has not approved',
  async () => {
    const phases = [
      '  - { id: build, thread: work, prompt: Build., check: "test -f ok || { echo broken; exit 1; }" }',
      '  - { id: review, thread: work, prompt: Review., advance: owner }',
      '',
    ].join('\n');
    await using shop = await TicketProject.project(
      TicketProject.phaseFile('{ threads: 6, device: 2 }', phases),
    );
    const { id } = await TicketProject.routed(shop, 'Fix', 'build,review');
    const refused = await shop.tickets(['phase', id, 'build', 'done']);
    expect(refused).toMatchObject({ code: 1, json: { status: 'error' } });
    expect(refused.json.message).toContain('broken');
    expect(TicketProject.status(await shop.tickets(['show', id]), 'build')?.status).toBe(
      'in_progress',
    );

    // The check runs in the worktree that the thread reported.
    await writeFile(path.join(shop.root, 'ok'), '');
    const built = await shop.tickets(['phase', id, 'build', 'done']);
    expect(TicketProject.status(built, 'review')?.status).toBe('in_progress');
    const unapproved = await shop.tickets(['phase', id, 'review', 'done']);
    expect(unapproved).toMatchObject({ code: 1 });
    expect(unapproved.json.message).toContain('--approved-by owner');
    const quote = ['--approved-by', 'owner', '--quote', 'Ship it.'];
    const approved = await shop.tickets(['phase', id, 'review', 'done', ...quote]);
    expect(approved).toMatchObject({ code: 0 });
    expect(approved.json.event?.data.blockedReason).toBe('Approved by owner: "Ship it."');
  },
  spawnBudget,
);

test(
  'when t3 fails, the phase is ready again and the log has one line with the error',
  async () => {
    await using shop = await TicketProject.project(
      TicketProject.phaseFile('{ threads: 6, device: 2 }', triageOwn),
    );
    const added = await shop.tickets(['add', 'Fix', '--description', 'x'], { FAKE_T3_FAIL: '1' });
    expect(added.code).toBe(0);
    expect(TicketProject.status(added, 'triage')).toMatchObject({ status: 'ready', thread: null });
    expect(TicketProject.status(added, 'triage')?.blockedReason).toContain(
      'The T3 Code server is not running.',
    );
    const log = await shop.log();
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ kind: 'fail', ticket: 'SH-1000', phase: 'triage' });
    expect(defined(log[0])['error']).toContain('The T3 Code server is not running.');
    await shop.tickets(['dispatch']);
    expect(TicketProject.status(await shop.tickets(['show', 'SH-1000']), 'triage')?.status).toBe(
      'in_progress',
    );
  },
  spawnBudget,
);

test(
  'a ready phase with no entry stays ready, and phases --check names a skill that is not installed',
  async () => {
    const build = '  - { id: build, thread: work, prompt: Build., skills: [deliver, nowhere] }\n';
    await using shop = await TicketProject.project(
      TicketProject.phaseFile('{ threads: 6, device: 2 }', build),
      {
        '.agents/skills/deliver/SKILL.md': '# Deliver\n',
      },
    );
    const added = await shop.tickets(['add', 'Fix', '--description', 'x']);
    expect(TicketProject.status(added, 'triage')?.status).toBe('ready');
    expect(added.json.dispatch).toMatchObject([
      { kind: 'skip', reason: 'The phase file has no entry.' },
    ]);
    expect(await shop.calls()).toEqual([]);
    expect(await shop.tickets(['phases', '--check'])).toMatchObject({
      code: 1,
      json: { message: 'The skill nowhere is not installed.' },
    });
  },
  spawnBudget,
);

test(
  'phases and phases --check create no ticket store',
  async () => {
    await using shop = await TicketProject.project(
      TicketProject.phaseFile('{ threads: 6, device: 2 }', triageOwn),
    );
    expect(await shop.tickets(['phases', '--check'])).toMatchObject({ code: 0 });
    expect(await shop.tickets(['phases'])).toMatchObject({ code: 0 });
    expect(existsSync(path.join(shop.root, '.git', 'clutch', 'tickets.sqlite'))).toBe(false);
    expect(await shop.tickets(['list'])).toMatchObject({ code: 0 });
    expect(existsSync(path.join(shop.root, '.git', 'clutch', 'tickets.sqlite'))).toBe(true);
  },
  spawnBudget,
);

test(
  'phases --check exits 1 on an unknown key or phase, and 0 on a valid file',
  async () => {
    const bad = '  - { id: lint, thread: work, prompt: Lint., colour: red }\n';
    await using shop = await TicketProject.project(
      TicketProject.phaseFile('{ threads: 6, device: 2 }', bad),
    );
    const checked = await shop.tickets(['phases', '--check']);
    expect(checked.code).toBe(1);
    expect(checked.json.message).toContain('phases[0].id has a value that is not allowed.');
    expect(checked.json.message).toContain('phases[0] has an unknown key: colour.');
    await writeFile(
      path.join(shop.root, '.clutch', 'phases.yaml'),
      TicketProject.phaseFile('{ threads: 6, device: 2 }', triageOwn),
    );
    expect(await shop.tickets(['phases', '--check'])).toMatchObject({ code: 0 });
  },
  spawnBudget,
);

/** The default phase file of Clutch, which a project gets on its first sync. */
const defaultPhases = await readFile(
  path.join(import.meta.dir, '..', '..', '..', '..', '.clutch', 'phases.yaml'),
  'utf-8',
);

test(
  'the default phase file passes the check, and triage of a full bug report starts Build in a new worktree',
  async () => {
    await using shop = await TicketProject.project(defaultPhases, {
      '.agents/skills/deliver/SKILL.md': '# Deliver\n',
      '.agents/skills/babysit-pr/SKILL.md': '# Babysit\n',
    });
    expect(await shop.tickets(['phases', '--check'])).toMatchObject({ code: 0 });
    const added = await shop.tickets(['add', 'Fix the total', '--description', 'The total is 0.']);
    const [triage] = await shop.calls();
    expect(defined(triage).slice(7, 11)).toEqual(['--provider', 'codex', '--model', 'gpt-6-luna']);
    expect(defined(triage).at(-1)).toContain('`mise exec -- bun run clutch tickets show SH-1000`');
    expect(defined(triage).at(-1)).toContain('hold the ticket');

    // The triage agent fills the requirements and writes a route with no planning and no design.
    const { id } = added.json.ticket;
    await shop.tickets(['edit', id, ...TicketProject.requirements]);
    await shop.tickets(['route', id, '--phases', 'build,deploy', '--reason', 'A clear bug.']);
    const done = await shop.tickets(['phase', id, 'triage', 'done']);
    expect(done.json.ticket.route).toEqual(['triage', 'build', 'deploy']);
    expect(TicketProject.status(done, 'build')).toMatchObject({
      status: 'in_progress',
      thread: 'thread-2',
    });
    const [, build] = await shop.calls();
    expect(defined(build).slice(11, 15)).toEqual([
      '--worktree',
      'origin/main',
      '--branch',
      'shop/sh-1000-fix-the-total',
    ]);
    expect(defined(build).slice(8, 11)).toEqual(['codex', '--model', 'gpt-6.2-sol']);
  },
  spawnBudget,
);

test(
  'a held ticket keeps its reason and starts Planning on Codex only after release',
  async () => {
    await using shop = await TicketProject.project(defaultPhases);
    const added = await shop.tickets(['add', 'Make it better', '--description', 'It is slow.']);
    const { id } = added.json.ticket;
    await shop.tickets(['route', id, '--phases', 'planning,build,deploy', '--reason', 'Vague.']);
    const reason = 'The route needs planning: the description names no place and no check.';
    await shop.tickets(['hold', id, '--reason', reason]);
    const done = await shop.tickets(['phase', id, 'triage', 'done']);
    expect(done.json.ticket.holdReason).toBe(reason);
    expect(TicketProject.status(done, 'planning')?.status).toBe('not_ready');
    const calls = await shop.calls();
    expect(calls.filter((call) => call[1] === 'start')).toHaveLength(1);
    await shop.tickets(['release', id]);
    const [, planning] = await shop.calls();
    expect(defined(planning).slice(7, 11)).toEqual([
      '--provider',
      'codex',
      '--model',
      'gpt-6.2-sol',
    ]);
  },
  spawnBudget,
);

test(
  'a work thread with no readable id cannot start a second thread when Build finishes',
  async () => {
    const phases =
      '  - { id: build, thread: work, prompt: Build. }\n  - { id: review, thread: work, prompt: Review. }\n';
    await using shop = await TicketProject.project(
      TicketProject.phaseFile('{ threads: 6, device: 2 }', phases),
    );
    const { id, done } = await TicketProject.routed(shop, 'Fix', 'build,review', {
      FAKE_T3_START: 'invalid',
    });
    expect(TicketProject.status(done, 'build')?.status).toBe('blocked');
    const built = await shop.tickets(['phase', id, 'build', 'done']);
    expect(built.json.ticket.holdReason).toContain('threadId');
    expect(TicketProject.status(built, 'review')?.status).toBe('not_ready');
    expect(await shop.calls()).toHaveLength(1);
  },
  spawnBudget,
);

test.each(['missing', 'invalid'])(
  'done retries the %s worktree lookup on the same thread and the check gets CLUTCH_TICKET',
  async (reply) => {
    const build =
      '  - { id: build, thread: work, prompt: Build., check: \'test "$CLUTCH_TICKET" = SH-1000 && test -f here\' }\n';
    await using shop = await TicketProject.project(
      TicketProject.phaseFile('{ threads: 6, device: 2 }', build),
    );
    const later = path.join(shop.home, 'worktree');
    await mkdir(later);
    await writeFile(path.join(later, 'here'), '');
    const env = reply === 'missing' ? { FAKE_WORKTREE: '' } : { FAKE_T3_SHOW: 'invalid' };
    const { id, done } = await TicketProject.routed(shop, 'Fix', 'build', env);
    expect(TicketProject.status(done, 'build')).toMatchObject({
      status: 'in_progress',
      thread: 'thread-1',
    });
    expect(done.json.ticket.links).toEqual([{ kind: 'branch', value: 'shop/sh-1000-fix' }]);
    expect(await shop.tickets(['dispatch'])).toMatchObject({ code: 0, json: { dispatch: [] } });
    const built = await shop.tickets(['phase', id, 'build', 'done'], { FAKE_WORKTREE: later });
    expect(built.code).toBe(0);
    expect(built.json.ticket.links.at(-1)).toEqual({ kind: 'worktree', value: later });
    const calls = await shop.calls();
    expect(calls.map((call) => call[1])).toEqual(['start', 'show', 'show']);
  },
  spawnBudget,
);

test(
  'a phase with workflow directs the thread to run clutch workflow run --ticket and phases --check validates it',
  async () => {
    const phases = [
      '  - { id: planning, thread: own, workflow: plan, prompt: Plan. }',
      '  - { id: build, thread: work, workflow: implement, prompt: Build. }',
      '  - { id: review, thread: work, workflow: ghost, prompt: Review. }',
      '',
    ].join('\n');
    await using shop = await TicketProject.project(
      TicketProject.phaseFile('{ threads: 6, device: 2 }', phases),
      {
        'factory/workflows/plan.machine.ts': '// stub\n',
        'factory/workflows/implement.machine.ts': '// stub\n',
      },
    );
    const checked = await shop.tickets(['phases', '--check']);
    expect(checked.code).toBe(1);
    expect(checked.json.message).toContain('factory/workflows/ghost.machine.ts');

    const { id } = await TicketProject.routed(shop, 'Wire workflows', 'planning,build,review');
    await shop.tickets(['phase', id, 'planning', 'done']);
    await shop.tickets(['phase', id, 'build', 'done']);
    const calls = await shop.calls();
    const planPrompt = defined(calls[0]).at(-1);
    const buildPrompt = defined(calls[1]).at(-1);
    const reviewPrompt = defined(calls[3]).at(-1);
    expect(planPrompt).toContain(
      `Run the verified workflow \`clutch workflow run plan --ticket ${id}\` to drive this phase.`,
    );
    expect(planPrompt).not.toContain('in this worktree');
    expect(buildPrompt).toContain(
      `Run the verified workflow \`clutch workflow run implement --ticket ${id}\` in this worktree to drive this phase.`,
    );
    expect(reviewPrompt).not.toContain('Run the verified workflow');
  },
  spawnBudget,
);
