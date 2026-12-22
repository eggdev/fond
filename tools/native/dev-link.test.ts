import { expect, test } from 'bun:test';

import * as BuildMachine from '@tools/native/build-machine';
import * as DevLink from '@tools/native/dev-link';
import type { DevServer } from '@tools/native/dev-link';
import { inRepo } from '@tools/testing/in-repo';

const servers: DevServer[] = [
  { url: 'http://clutch.localhost:1355', health: '/' },
  { url: 'http://api.clutch.localhost:1355', health: '/health' },
];

/** The exit code of one probe, and the HTTP status that curl prints when a server answers. */
type Probe = { readonly code: number; readonly status?: string; readonly error?: string };

const ok: Probe = { code: 0, status: '200' };
const refused: Probe = { code: 7 };

type Answers = {
  readonly running?: ReadonlyArray<number>;
  readonly forward?: number;
  readonly probe?: Probe;
  readonly kill?: number;
  /** Whether the probe throws, as a capture that cannot spawn does. */
  readonly probeThrows?: boolean;
};

/**
 * A fake `capture` that records each call, and answers the look for a forward
 * (one code per look, the last repeats), the forward, each probe and the kill.
 */
function fake(answers: Answers = {}, forwardError = '') {
  const calls: ReadonlyArray<string>[] = [];
  const looks = [...(answers.running ?? [0])];
  const capture = (argv: ReadonlyArray<string>) => {
    calls.push(argv);
    if (argv[0] === 'pgrep') {
      return { code: (looks.length > 1 ? looks.shift() : looks[0]) ?? 0, stdout: '', stderr: '' };
    }
    if (argv[0] === 'pkill') {
      return { code: answers.kill ?? 0, stdout: '', stderr: 'pkill: bad' };
    }
    if (argv.includes('-R')) {
      return { code: answers.forward ?? 0, stdout: '', stderr: forwardError };
    }
    if (answers.probeThrows) {
      throw new Error('spawn failed');
    }
    const { code, status = '', error = '' } = answers.probe ?? ok;
    return { code, stdout: status, stderr: error };
  };
  return { calls, capture };
}

const machine = () => ({ ssh: 'builder.test', root: '/builds' });
const quiet = (line: string) => line.length;

function link(list: ReadonlyArray<DevServer>, runner: ReturnType<typeof fake>) {
  const lines: string[] = [];
  const run = () =>
    DevLink.linkDevServers(list, {
      log: (line) => lines.push(line),
      machine,
      capture: runner.capture,
      port: 11_355,
    });
  return { lines, run };
}

const forwardLine =
  'Forwarding port 11355 of the build machine to port 1355 of the dev servers of this machine.';
const pattern = '-R 11355:127\\.0\\.0\\.1:1355 builder\\.test$';
const look = ['pgrep', '-f', '--', pattern];
const probe = (url: string) => [
  'ssh',
  ...BuildMachine.sshOptions,
  'builder.test',
  `zsh -lc 'curl -sS -o /dev/null -w "%{http_code}" -m 5 "${url}"'`,
];
const probes = [
  probe('http://clutch.localhost:11355/'),
  probe('http://api.clutch.localhost:11355/health'),
];

test('when this machine already runs the forward, no forward starts, and each server is probed', () => {
  const runner = fake();
  const { lines, run } = link(servers, runner);
  expect(run()).toBe(false);
  expect(lines).toEqual([]);
  expect(runner.calls).toEqual([look, ...probes]);
});

test('when no forward runs, the link starts its own, probes each server, and says it started it', () => {
  const runner = fake({ running: [1] });
  const { lines, run } = link(servers, runner);
  expect(run()).toBe(true);
  expect(lines).toEqual([forwardLine]);
  expect(runner.calls).toHaveLength(4);
  // The forward writes no output that capture would wait for.
  expect(runner.calls[1]?.slice(0, 2)).toEqual(['sh', '-c']);
  expect(runner.calls[1]?.slice(3)).toEqual([
    'forward',
    'ssh',
    '-f',
    '-N',
    ...BuildMachine.sshOptions,
    '-o',
    'ExitOnForwardFailure=yes',
    '-R',
    '11355:127.0.0.1:1355',
    'builder.test',
  ]);
  expect(runner.calls.slice(2)).toEqual(probes);
});

test('a forward that fails refuses before any probe, names the port, and names no machine', () => {
  const runner = fake(
    { running: [1], forward: 255 },
    'remote port forwarding failed for listen port 11355\n',
  );
  // The exact message holds no ssh name.
  expect(link(servers, runner).run).toThrow(
    /^The build machine could not forward port 11355 to this machine: remote port forwarding failed for listen port 11355\. Another listener holds that port there\. Set another `devicePort` in the build machine setting\. See docs\/contributing\/setup\/native\.md#the-dev-server-link\.$/u,
  );
  // No probe runs, and the cleanup stops anything that the failed forward left.
  expect(runner.calls.map((call) => call[0])).toEqual(['pgrep', 'sh', 'pkill']);
});

test('a server that does not answer through the forward refuses, and names its URL', () => {
  expect(link(servers, fake({ probe: refused })).run).toThrow(
    'The build machine cannot reach http://clutch.localhost:11355. Start the dev servers with `mise exec -- bun run dev`, then run the command again.',
  );
  expect(link(servers, fake({ probe: { code: 0, status: '503' } })).run).toThrow(
    'The build machine cannot reach http://clutch.localhost:11355 (HTTP 503).',
  );
});

test('a URL or health path that the remote shell would read is refused before the probe', () => {
  for (const server of [
    { url: 'http://a.localhost:1355', health: '/$(id)' },
    { url: 'http://a.localhost:1355', health: "/it's" },
  ]) {
    const runner = fake({ running: [1] });
    expect(link([server], runner).run).toThrow('so the probe cannot send it');
    // The refusal comes before any call, so no forward starts.
    expect(runner.calls).toEqual([]);
  }
});

test('dev servers on two ports refuse before any call', () => {
  const runner = fake();
  const two = [
    servers[0] ?? { url: '', health: '/' },
    { url: 'http://api.localhost:8787', health: '/health' },
  ];
  expect(link(two, runner).run).toThrow('The dev servers answer on the ports 1355, 8787');
  expect(runner.calls).toEqual([]);
});

test('a forward that this link started stops again when the link fails, also when the probe throws', () => {
  for (const answers of [
    { probe: refused },
    { probe: { code: 255, error: 'ssh: connect to host builder.test: refused' } },
    { probeThrows: true },
  ]) {
    const runner = fake({ running: [1], ...answers });
    expect(link(servers, runner).run).toThrow();
    expect(runner.calls.at(-1)).toEqual(['pkill', '-f', '--', pattern]);
  }
  // A forward of another run stays up.
  const borrowed = fake({ probe: refused });
  expect(link(servers, borrowed).run).toThrow();
  expect(borrowed.calls.map((call) => call[0])).not.toContain('pkill');
});

function cut(runner: ReturnType<typeof fake>) {
  const waits: number[] = [];
  const run = () =>
    DevLink.cutDevLink(servers, {
      log: quiet,
      machine,
      capture: runner.capture,
      port: 11_355,
      sleep: (ms) => waits.push(ms),
    });
  return { run, waits };
}

test('the cut stops the forward, waits until it has ended, and checks that no server answers', () => {
  const runner = fake({ running: [0, 0, 1], probe: refused });
  const { run, waits } = cut(runner);
  run();
  expect(waits).toEqual([100, 100]);
  expect(runner.calls).toEqual([['pkill', '-f', '--', pattern], look, look, look, look, ...probes]);
});

test('a cut with no forward running is no error, and a kill that fails is one', () => {
  const none = fake({ running: [1], kill: 1, probe: refused });
  cut(none).run();
  expect(none.calls).toEqual([['pkill', '-f', '--', pattern], look, look, ...probes]);
  expect(cut(fake({ kill: 2 })).run).toThrow(
    'Could not stop the forward of port 11355: pkill: bad',
  );
});

test('a forward that still runs after 5 seconds fails the cut, so no offline step passes while online', () => {
  const runner = fake({ running: [0], probe: refused });
  const { run, waits } = cut(runner);
  expect(run).toThrow('The forward of port 11355 still runs 5 seconds after its stop.');
  expect(waits).toHaveLength(50);
});

test('any HTTP answer after the cut fails it, an error status too, and names the server', () => {
  for (const answer of [ok, { code: 0, status: '503' }, { code: 0, status: '404' }]) {
    expect(cut(fake({ running: [1], probe: answer })).run).toThrow(
      'The build machine still reaches http://clutch.localhost:11355 after the forward stopped, so the device is not offline.',
    );
  }
});

test('only a refused or timed-out connection counts as offline', () => {
  for (const code of [6, 7, 28, 52, 56]) {
    const runner = fake({ running: [1], probe: { code } });
    cut(runner).run();
    // The cut asked each server, and none answered.
    expect(runner.calls.slice(-2)).toEqual(probes);
  }
});

test('a probe that cannot run fails the cut, and never counts as offline', () => {
  expect(cut(fake({ running: [1], probe: { code: 255, error: 'ssh: timed out' } })).run).toThrow(
    'The probe of http://clutch.localhost:11355/ could not reach the build machine: ssh: timed out',
  );
  expect(cut(fake({ running: [1], probe: { code: 3, error: 'bad URL' } })).run).toThrow(
    'The probe of http://clutch.localhost:11355/ failed with curl exit 3: bad URL',
  );
});

test('the HTTPS probe keeps the device hostname and uses the public proxy CA over ssh stdin', async () => {
  await inRepo({ 'ca.pem': 'public test certificate' }, (root) => {
    const runner = fake();
    const inputs: (string | undefined)[] = [];
    const https = [{ url: 'https://api.clutch.localhost:1355', health: '/health' }];
    expect(
      DevLink.linkDevServers(https, {
        machine,
        log: quiet,
        port: 11_355,
        caFile: () => `${root}/ca.pem`,
        capture: (argv, stdin) => {
          inputs.push(stdin);
          return runner.capture(argv);
        },
      }),
    ).toBe(false);
    expect(inputs).toEqual([undefined, 'public test certificate']);
    expect(runner.calls[1]?.at(-1)).toContain(
      '--cacert /dev/stdin "https://api.clutch.localhost:11355/health"',
    );
  });
});

test('a simulator on this Mac probes the actual dev servers without opening a tunnel', () => {
  const runner = fake();
  const options = {
    machine: () => ({ ssh: 'local', root: '/builds' }),
    log: quiet,
    capture: runner.capture,
    port: 1355,
  };
  expect(DevLink.linkDevServers(servers, options)).toBe(false);
  expect(runner.calls.map((call) => call[0])).toEqual(['zsh', 'zsh']);
  expect(runner.calls[1]?.at(-1)).toContain('http://api.clutch.localhost:1355/health');
  expect(() => DevLink.cutDevLink(servers, options)).toThrow('offline');
  expect(() => DevLink.linkDevServers(servers, { ...options, port: 11_355 })).toThrow('devicePort');
  expect(() =>
    DevLink.linkDevServers(servers, { ...options, capture: fake({ probe: refused }).capture }),
  ).toThrow('cannot reach');
});
