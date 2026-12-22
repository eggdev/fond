import { readFileSync } from 'node:fs';

import * as DevProxy from '@tools/dev-proxy';
import * as NativeBuildMachine from '@tools/native/build-machine';
import type { BuildMachine } from '@tools/native/build-machine';
import * as DeviceHost from '@tools/native/device-host';

// A pool device runs on the build machine, so it cannot reach the dev servers of this machine
// by a `localhost` name. A simulator shares the network of its Mac, and the Mac resolves each
// `*.localhost` name to itself. So a forward from the device port of the build machine to the dev
// proxy port of this machine makes each dev server answer there at its own name. The device port
// differs from the dev proxy port, so a dev proxy on the build machine never blocks the link.
// The link is also the network
// of a native journey: an `offline` step cuts it. A script step of a flow runs synchronously,
// so each call here is synchronous too.
// See docs/contributing/setup/native.md#the-dev-server-link.

/** A dev server of this machine: its URL and the path that answers when it is up. */
export type DevServer = { readonly url: string; readonly health: string };

/** Runs one command on this machine and waits for it. A test gives a fake. */
type Capture = (
  argv: ReadonlyArray<string>,
  stdin?: string,
) => {
  code: number;
  stdout: string;
  stderr: string;
};

const spawnCapture: Capture = (argv, stdin) => {
  const child = Bun.spawnSync([...argv], {
    stdin: stdin === undefined ? 'ignore' : Buffer.from(stdin),
    stderr: 'pipe',
  });
  return { code: child.exitCode, stdout: `${child.stdout}`, stderr: `${child.stderr}` };
};

export type LinkOptions = {
  readonly log: (line: string) => void;
  readonly machine?: () => BuildMachine;
  readonly capture?: Capture;
  /** Waits this many milliseconds. A test gives one that returns at once. */
  readonly sleep?: (ms: number) => void;
  /** The device port of the build machine. It defaults to the setting. */
  readonly port?: number;
  /** The local proxy's public root certificate, read only for HTTPS probes. */
  readonly caFile?: () => string | undefined;
};

/** The one port of the dev proxy, which each dev server URL carries. */
function portOf(servers: ReadonlyArray<DevServer>): string {
  const ports = new Set(
    servers.map(({ url }) => {
      const parsed = new URL(url);
      return parsed.port || (parsed.protocol === 'https:' ? '443' : '80');
    }),
  );
  const [port] = ports;
  if (ports.size !== 1 || port === undefined) {
    throw new DeviceHost.DeviceHostError(
      `The dev servers answer on the ports ${[...ports].join(', ')}, and the link forwards one port. Run each dev server behind the dev proxy, with \`mise exec -- bun run dev\`.`,
    );
  }
  return port;
}

/** Text that a remote shell reads as is inside double quotes, which sit inside single quotes. */
const quotable = (text: string) => !/["$`\\']/u.test(text);

/**
 * The health URL of a dev server, which the probe sends inside quotes of a
 * remote shell. It refuses a URL that the shell would read, before any call.
 */
function targetOf({ url, health }: DevServer): string {
  const target = new URL(health, url).href;
  if (!quotable(url) || !quotable(health) || !quotable(target)) {
    throw new DeviceHost.DeviceHostError(
      `The dev server URL ${url} or its health path ${health} holds a quote, \`$\`, a backtick or \`\\\`, so the probe cannot send it.`,
    );
  }
  return target;
}

/** The curl codes of a failed transport: no host, refused, timed out, an empty reply, a broken reply. */
const transportFailures = new Set([6, 7, 28, 52, 56]);

/**
 * What one probe from the build machine gets: the HTTP status of any answer,
 * or `null` when no server answers at all. An ssh failure or another curl
 * failure throws, since it says nothing of the server.
 */
function probe(target: string, ssh: string, capture: Capture, ca?: string): number | null {
  const cert = ca && target.startsWith('https:') ? ca : undefined;
  const result = capture(
    NativeBuildMachine.remote(
      ssh,
      `curl -sS -o /dev/null -w "%{http_code}" -m 5${cert ? ' --cacert /dev/stdin' : ''} "${target}"`,
    ),
    cert,
  );
  if (result.code === 0) {
    return Number(result.stdout.trim());
  }
  if (transportFailures.has(result.code)) {
    return null;
  }
  // ssh exits 255 for its own failure, and with the code of curl otherwise.
  throw new DeviceHost.DeviceHostError(
    result.code === 255
      ? `The probe of ${target} could not reach the build machine: ${result.stderr.trim()}`
      : `The probe of ${target} failed with curl exit ${result.code}: ${result.stderr.trim()}`,
  );
}

/** What one link joins: the dev proxy port here, the device port there, and the probe of each server. */
function linkOf(servers: ReadonlyArray<DevServer>, options: LinkOptions) {
  const local = portOf(servers);
  const device = String(options.port ?? NativeBuildMachine.devicePortOf());
  // Each server answers on the build machine at its own name and the device port.
  const targets = servers.map(({ url, health }) => {
    const at = NativeBuildMachine.deviceUrl(url, Number(device));
    return { url: at, target: targetOf({ url: at, health }) };
  });
  const caPath = targets.some(({ url }) => url.startsWith('https:'))
    ? (options.caFile ?? DevProxy.portlessCA)()
    : undefined;
  const { ssh } = (options.machine ?? NativeBuildMachine.buildMachineOf)();
  return {
    local,
    device,
    targets,
    ssh,
    capture: options.capture ?? spawnCapture,
    ca: caPath ? readFileSync(caPath, 'utf-8') : undefined,
    // What names the forward in `pgrep -f` and `pkill -f`: its exact `-R` and machine.
    pattern: `-R ${device}:127\\.0\\.0\\.1:${local} ${ssh.replaceAll('.', '\\.')}$`,
  };
}

/** The forward of the device port of the build machine to the dev proxy port of this machine. */
function forwardOf(device: string, local: string, ssh: string): string[] {
  return [
    'ssh',
    '-f',
    '-N',
    ...NativeBuildMachine.sshOptions,
    '-o',
    'ExitOnForwardFailure=yes',
    '-R',
    `${device}:127.0.0.1:${local}`,
    ssh,
  ];
}

/**
 * Makes each dev server of this machine answer on the build machine. The link
 * starts its own forward unless this machine already runs it, then probes each
 * server from the build machine. So an answer of another server on that port,
 * such as one of the build machine or of the forward of another machine, never
 * counts. Returns whether it started the forward, so the run that started it
 * can stop it with `cutDevLink`. The messages name no machine.
 */
export function linkDevServers(servers: ReadonlyArray<DevServer>, options: LinkOptions): boolean {
  if (servers.length === 0) {
    return false;
  }
  const { local, device, targets, ssh, capture, ca, pattern } = linkOf(servers, options);
  // pgrep exits 0 when a process of this machine runs the exact forward command.
  if (ssh === 'local' && device !== local) {
    throw new DeviceHost.DeviceHostError(`Set devicePort to ${local} for a simulator on this Mac.`);
  }
  const running = ssh === 'local' || capture(['pgrep', '-f', '--', pattern]).code === 0;
  let linked = false;
  try {
    if (!running) {
      options.log(
        `Forwarding port ${device} of the build machine to port ${local} of the dev servers of this machine.`,
      );
      // ssh -f keeps its output open in its background process, so the capture would wait for the
      // forward to end. The forward writes its errors to a file, and the capture reads only that file.
      const started = capture([
        'sh',
        '-c',
        'log="$(mktemp)"; "$@" >/dev/null 2>"$log"; code=$?; cat "$log" >&2; rm -f "$log"; exit $code',
        'forward',
        ...forwardOf(device, local, ssh),
      ]);
      if (started.code !== 0) {
        throw new DeviceHost.DeviceHostError(
          `The build machine could not forward port ${device} to this machine: ${started.stderr.trim()}. Another listener holds that port there. Set another \`devicePort\` in the build machine setting. See docs/contributing/setup/native.md#the-dev-server-link.`,
        );
      }
    }
    for (const { url, target } of targets) {
      const status = probe(target, ssh, capture, ca);
      if (status === null || status >= 400) {
        throw new DeviceHost.DeviceHostError(
          `The build machine cannot reach ${url}${status === null ? '' : ` (HTTP ${status})`}. Start the dev servers with \`mise exec -- bun run dev\`, then run the command again.`,
        );
      }
    }
    linked = true;
    return !running;
  } finally {
    // A forward that this call started serves no run when the link fails, so it stops.
    if (!running && !linked) {
      capture(['pkill', '-f', '--', pattern]);
    }
  }
}

/**
 * Stops the forward of the dev proxy port, so the device reaches no dev server
 * of this machine. An `offline` step of a journey calls it, and the run that
 * started the forward calls it at its end. A forward that does not run is no
 * error. It refuses when the forward does not end within 5 seconds, or when
 * any HTTP server still answers on the port of the build machine, so an
 * offline step never passes while the device is online. Only a refused or
 * timed-out connection counts as offline, and a probe that cannot run throws.
 */
export function cutDevLink(servers: ReadonlyArray<DevServer>, options: LinkOptions): void {
  if (servers.length === 0) {
    return;
  }
  const { device: port, targets, ssh, capture, ca, pattern } = linkOf(servers, options);
  if (ssh === 'local') {
    throw new DeviceHost.DeviceHostError(
      'A local simulator shares the dev proxy. Use a forwarded device for an offline step.',
    );
  }
  // pkill exits 1 when no process matched, which is the state it makes.
  const cut = capture(['pkill', '-f', '--', pattern]);
  if (cut.code > 1) {
    throw new DeviceHost.DeviceHostError(
      `Could not stop the forward of port ${port}: ${cut.stderr.trim()}`,
    );
  }
  // The forward ends a moment after the signal. A link that starts before then would find it.
  const alive = () => capture(['pgrep', '-f', '--', pattern]).code === 0;
  for (let wait = 0; wait < 50 && alive(); wait += 1) {
    (options.sleep ?? Bun.sleepSync)(100);
  }
  if (alive()) {
    throw new DeviceHost.DeviceHostError(
      `The forward of port ${port} still runs 5 seconds after its stop.`,
    );
  }
  // Any HTTP answer, also an error status, means that the port still serves the device.
  const up = targets.find(({ target }) => probe(target, ssh, capture, ca) !== null);
  if (up !== undefined) {
    throw new DeviceHost.DeviceHostError(
      `The build machine still reaches ${up.url} after the forward stopped, so the device is not offline.`,
    );
  }
}
