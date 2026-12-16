import { expect, test } from 'bun:test';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as Prereqs from '@tools/prereqs';
import type { Probe } from '@tools/prereqs';

/** A machine whose commands answer by their first two words. A missing word is a missing program. */
const machine =
  (answers: Record<string, { code?: number; out: string }>): Probe =>
  (command) => {
    const found = answers[command.slice(0, 2).join(' ')];
    return Promise.resolve(found ? { code: found.code ?? 0, out: found.out } : null);
  };

const everything = {
  'docker --version': { out: 'Docker version 29.2.1, build abc\n' },
  'docker info': { out: '29.2.1\n' },
  'act --version': { out: 'act version 0.2.80\n' },
  'claude --version': { out: '2.1.0 (Claude Code)\n' },
  'claude auth': { out: '{"loggedIn": true}\n' },
  'tailscale status': {
    out: JSON.stringify({
      BackendState: 'Running',
      Self: { DNSName: 'dev.example.ts.net.', Capabilities: ['https'] },
    }),
  },
  'gh --version': { out: 'gh version 2.63.0 (2026-01-01)\n' },
  'gh auth': { out: '' },
  'mise --version': { out: '2026.9.12 linux-arm64\n' },
};

/** A home whose T3 Code names one device pool at `url`. */
async function home(hosts: { gatewayUrl: string }[]) {
  const dir = await mkdtemp(path.join(tmpdir(), 'prereqs-'));
  await mkdir(path.join(dir, '.t3/userdata'), { recursive: true });
  await writeFile(
    path.join(dir, '.t3/userdata/settings.json'),
    JSON.stringify({ simlockDeviceHosts: hosts, simlockDeviceHostsEnabled: true }),
  );
  return dir;
}

test('a ready machine reports each version and blocks nothing', async () => {
  const dir = await home([{ gatewayUrl: 'https://pool.test' }]);
  try {
    const found = await Prereqs.prereqs(machine(everything), () => Promise.resolve(true), dir);
    expect(found.every((item) => item.ok)).toBe(true);
    const screen = Prereqs.render(found);
    expect(screen).toContain('Docker       29.2.1, daemon up');
    expect(screen).toContain('Claude CLI   2.1.0, logged in');
    expect(screen).toContain('Device pool  1 of 1 reachable');
    expect(screen).not.toContain('Blocks');
    expect(screen.split('\n').at(-1)).toBe('Everything is here.');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('each missing tool says what it blocks, and nothing it reads is printed', async () => {
  const dir = await home([{ gatewayUrl: 'https://secret-pool.test' }]);
  try {
    const { 'act --version': _act, ...noAct } = everything;
    const found = await Prereqs.prereqs(
      machine({
        ...noAct,
        'docker info': { code: 1, out: '' },
        'claude auth': { code: 1, out: '{"loggedIn": false}' },
        'tailscale status': { out: '{"BackendState": "Stopped"}' },
        'gh auth': { code: 1, out: '' },
      }),
      () => Promise.resolve(false),
      dir,
    );
    const screen = Prereqs.render(found);
    expect(screen).toContain('missing  Docker       29.2.1, daemon down. Blocks local CI');
    expect(screen).toContain('missing  act          not installed. Blocks running a CI workflow');
    expect(screen).toContain('missing  Claude CLI   2.1.0, not logged in. Blocks Claude sessions');
    expect(screen).toContain('missing  Tailscale    not connected. Blocks sharing dev servers');
    expect(screen).toContain('missing  gh           2.63.0, not logged in. Blocks pull requests');
    expect(screen).toContain('missing  Device pool  0 of 1 reachable. Blocks native journeys');
    expect(screen).toContain('ok       mise         2026.9.12');
    expect(screen).not.toContain('secret-pool');
    expect(screen.split('\n').at(-1)).toStartWith('6 missing. Kickoff goes on');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('a machine without T3 Code names no device pool', async () => {
  const found = await Prereqs.prereqs(machine(everything), () => Promise.resolve(true), tmpdir());
  expect(found.find((item) => item.name === 'Device pool')).toMatchObject({
    ok: false,
    detail: 'none in T3 Code',
  });
});
