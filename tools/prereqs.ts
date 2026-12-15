import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';

import * as DevProxy from '@tools/dev-proxy';

/**
 * The prerequisites screen. Kickoff runs it first. In one screen it says, for
 * each tool on this machine, whether it is there, its version, and what its
 * absence blocks: Docker, `act`, the Claude CLI and its login, Tailscale, the
 * `gh` login, mise, and the device pool of T3 Code. It informs and gates
 * nothing, so it always exits 0. It prints no account, host or token.
 */

/** The output of one command: its exit code and its stdout, or null when the program is missing. */
export type Probe = (command: string[]) => Promise<{ code: number; out: string } | null>;

/** Whether the device pool answers, given its gateway URL. */
export type Reach = (url: string) => Promise<boolean>;

export type Prereq = {
  name: string;
  /** Present and usable. */
  ok: boolean;
  /** The version or the state, such as `2.63.0` or `not logged in`. */
  detail: string;
  /** What is blocked while it is not ok. */
  blocks: string;
};

const firstLine = (text: string) => text.trim().split('\n')[0] ?? '';
/** The first version number in `text`, or the first line when there is none. */
const versionIn = (text: string) => /\d+\.\d+(?:\.\d+)?/u.exec(text)?.[0] ?? firstLine(text);

/** A tool whose version command alone says whether it is usable. */
async function version(probe: Probe, name: string, command: string[], blocks: string) {
  const result = await probe(command);
  if (result === null) {
    return { name, ok: false, detail: 'not installed', blocks };
  }
  return {
    name,
    ok: result.code === 0,
    detail: result.code === 0 ? versionIn(result.out) : 'fails',
    blocks,
  };
}

async function docker(probe: Probe): Promise<Prereq> {
  const blocks = 'local CI: its jobs run in containers';
  const installed = await probe(['docker', '--version']);
  if (installed === null) {
    return { name: 'Docker', ok: false, detail: 'not installed', blocks };
  }
  const daemon = await probe(['docker', 'info', '--format', '{{.ServerVersion}}']);
  return daemon?.code === 0
    ? { name: 'Docker', ok: true, detail: `${firstLine(daemon.out)}, daemon up`, blocks }
    : { name: 'Docker', ok: false, detail: `${versionIn(installed.out)}, daemon down`, blocks };
}

async function claude(probe: Probe): Promise<Prereq> {
  const blocks = 'Claude sessions: pre-CI review and agent tasks use the Claude CLI';
  const installed = await probe(['claude', '--version']);
  if (installed === null || installed.code !== 0) {
    return { name: 'Claude CLI', ok: false, detail: 'not installed', blocks };
  }
  const status = await probe(['claude', 'auth', 'status']);
  let loggedIn = false;
  try {
    loggedIn = (JSON.parse(status?.out ?? '') as { loggedIn?: unknown }).loggedIn === true;
  } catch {
    loggedIn = false;
  }
  const at = versionIn(installed.out);
  return loggedIn
    ? { name: 'Claude CLI', ok: true, detail: `${at}, logged in`, blocks }
    : { name: 'Claude CLI', ok: false, detail: `${at}, not logged in`, blocks };
}

async function tailscale(probe: Probe): Promise<Prereq> {
  const blocks = 'sharing dev servers on the tailnet (local HTTPS still works)';
  const status = await probe(['tailscale', 'status', '--json']);
  const prefs = await probe(['tailscale', 'debug', 'prefs']);
  const share = DevProxy.tailnetStatus(
    undefined,
    () => status && 'tailscale',
    () => (status?.code === 0 ? status.out : undefined),
    (_, fromStatus) =>
      DevProxy.linuxOperator(fromStatus, () => (prefs?.code === 0 ? prefs.out : undefined)),
  );
  return 'host' in share
    ? { name: 'Tailscale', ok: true, detail: 'connected, HTTPS enabled', blocks }
    : { name: 'Tailscale', ok: false, detail: share.reason.replace(/^Tailscale /u, ''), blocks };
}

async function gh(probe: Probe): Promise<Prereq> {
  const blocks =
    'pull requests: bun run pr opens, judges and merges them, and deploy posts statuses';
  const installed = await probe(['gh', '--version']);
  if (installed === null) {
    return { name: 'gh', ok: false, detail: 'not installed', blocks };
  }
  const auth = await probe(['gh', 'auth', 'status']);
  const at = versionIn(installed.out);
  return auth?.code === 0
    ? { name: 'gh', ok: true, detail: `${at}, logged in`, blocks }
    : { name: 'gh', ok: false, detail: `${at}, not logged in`, blocks };
}

/** The device pool that T3 Code names, and whether its gateway answers. */
async function devicePool(home: string, reach: Reach): Promise<Prereq> {
  const blocks = 'native journeys: they run on a simulator or an emulator of the pool';
  const file = path.join(home, '.t3', 'userdata', 'settings.json');
  const settings = (await readFile(file, 'utf-8')
    .then((text) => JSON.parse(text) as Record<string, unknown>)
    .catch(() => null)) as {
    simlockDeviceHosts?: unknown;
    simlockDeviceHostsEnabled?: unknown;
  } | null;
  const hosts = Array.isArray(settings?.simlockDeviceHosts) ? settings.simlockDeviceHosts : [];
  if (settings?.simlockDeviceHostsEnabled === false || hosts.length === 0) {
    return { name: 'Device pool', ok: false, detail: 'none in T3 Code', blocks };
  }
  const urls = hosts.flatMap((host: unknown) => {
    const url = (host as { gatewayUrl?: unknown } | null)?.gatewayUrl;
    return typeof url === 'string' ? [url] : [];
  });
  const answered = await Promise.all(urls.map((url) => reach(url)));
  const up = answered.filter(Boolean).length;
  return {
    name: 'Device pool',
    ok: up > 0,
    detail: `${up} of ${hosts.length} reachable`,
    blocks,
  };
}

/** Every prerequisite of this machine. */
export function prereqs(probe: Probe, reach: Reach, home = homedir()): Promise<Prereq[]> {
  return Promise.all([
    docker(probe),
    version(probe, 'act', ['act', '--version'], 'running a CI workflow by hand with act'),
    claude(probe),
    tailscale(probe),
    gh(probe),
    version(probe, 'mise', ['mise', '--version'], 'the pinned tools: every `mise exec --` command'),
    devicePool(home, reach),
  ]);
}

/** The screen: one line for each prerequisite, and what each missing one blocks. */
export function render(found: Prereq[]) {
  const width = Math.max(...found.map((item) => item.name.length));
  const lines = found.map(
    (item) =>
      `${item.ok ? 'ok     ' : 'missing'}  ${item.name.padEnd(width)}  ${item.detail}${item.ok ? '' : `. Blocks ${item.blocks}.`}`,
  );
  const missing = found.filter((item) => !item.ok).length;
  return [
    'Prerequisites of this machine:',
    ...lines,
    missing === 0
      ? 'Everything is here.'
      : `${missing} missing. Kickoff goes on; each one blocks only what its line names.`,
  ].join('\n');
}

/** Runs a command with a time limit, or gives null when its program is missing. */
const spawnProbe: Probe = async (command) => {
  if (!command[0] || Bun.which(command[0]) === null) {
    return null;
  }
  const child = Bun.spawn(command, { stdout: 'pipe', stderr: 'ignore', timeout: 10_000 });
  const [out, code] = await Promise.all([new Response(child.stdout).text(), child.exited]);
  return { code, out };
};

/** Whether `url` answers at all within 3 seconds. Any HTTP status counts. */
const fetchReach: Reach = async (url) => {
  try {
    await fetch(url, { signal: AbortSignal.timeout(3000) });
    return true;
  } catch {
    return false;
  }
};

if (import.meta.main) {
  console.log(render(await prereqs(spawnProbe, fetchReach)));
}
