import { expect, test } from 'bun:test';

import type { FingerprintTool } from '@tools/native/build';
import type { BuildMachine, Runner } from '@tools/native/build-machine';
import type { DeviceHost } from '@tools/native/device-host';
import * as Preflight from '@tools/native/preflight';
import * as PreflightChecks from '@tools/native/preflight-checks';
import { inRepo } from '@tools/testing/in-repo';

const hashA = 'a'.repeat(40);
const hashB = 'b'.repeat(40);

const nativeRepo = {
  'apps/native/package.json': JSON.stringify({
    name: '@repo/native',
    dependencies: { expo: '55.0.0' },
  }),
  'apps/native/app.json': JSON.stringify({
    expo: { ios: { bundleIdentifier: 'com.example.native' } },
  }),
  'apps/native/native-fingerprint.json': JSON.stringify({
    ios: { hash: hashA, sources: [{ id: 'expo' }] },
  }),
  'factory/runners/spark.yaml': [
    'description: Spark.',
    'machine: spark',
    't3_environment: local',
    'workspace: worktree',
    'native_build:',
    '  strategy: local-mac',
    '  build_volume: /Volumes/Dev',
    '  min_free_gb: 10',
    'device_host:',
    '  kind: t3-code',
    '  min_free_gb: 6',
    '',
  ].join('\n'),
};

const machine = (): BuildMachine => ({ ssh: 'mac-mini', root: '/Volumes/Dev/builds' });
const dfLine = (availKb: number) =>
  `Filesystem 1024-blocks Used Available Capacity Mounted on\n/dev/disk3s1 100000000 50000000 ${availKb} 50% /Volumes/Dev\n`;

const fakeFingerprint =
  (hash: string): ((appRoot: string) => Promise<FingerprintTool>) =>
  () =>
    Promise.resolve({
      create: () => Promise.resolve({ hash, sources: [{ id: 'expo' }] }),
    });

const fakeRunner = (stdout: string, code = 0, stderr = ''): Pick<Runner, 'capture'> => ({
  capture: () => Promise.resolve({ code, stdout, stderr }),
});

test('parseDfAvailableGb parses POSIX df -kP output cleanly', () => {
  expect(PreflightChecks.parseDfAvailableGb(dfLine(15 * 1024 * 1024))).toBe(15);
  expect(PreflightChecks.parseDfAvailableGb(dfLine(2.4 * 1024 * 1024))).toBe(2.4);
  expect(PreflightChecks.parseDfAvailableGb('not valid')).toBeNull();
});

test('preflight passes when build host, disk space, fingerprint, metro and device host are healthy', async () => {
  await inRepo(nativeRepo, async (root) => {
    const host: DeviceHost = {
      name: 'pool',
      id: () => '/tmp/agent-device',
      device: () => ({ exitCode: 0, output: '{"data":{"devices":[{"model":"iPhone 17"}]}}' }),
    };
    const result = await Preflight.runNativePreflight({
      root,
      platform: 'ios',
      configuration: 'Debug',
      requireMetro: true,
      requireDevice: true,
      machine,
      runner: fakeRunner(dfLine(25 * 1024 * 1024)),
      fingerprintTool: fakeFingerprint(hashA),
      probeMetro: () => Promise.resolve('packager-status:running'),
      host: () => host,
    });
    expect(result.ok).toBe(true);
    expect(result.checks.map((c) => `${c.id}:${c.status}`)).toEqual([
      'build-host:pass',
      'disk-space:pass',
      'fingerprint:pass',
      'metro:pass',
      'device-host:pass',
    ]);
  });
});

test('preflight fails fast on low disk space, stale fingerprint, Metro conflict on Release, and daemon RPC mismatch', async () => {
  await inRepo(nativeRepo, async (root) => {
    const mismatchHost: DeviceHost = {
      name: 'pool',
      id: () => '/tmp/agent-device',
      device: () => ({
        exitCode: 1,
        output: 'client/daemon RPC protocol version mismatch',
      }),
    };
    const result = await Preflight.runNativePreflight({
      root,
      platform: 'ios',
      configuration: 'Release',
      requireDevice: true,
      machine,
      runner: fakeRunner(dfLine(2 * 1024 * 1024)),
      fingerprintTool: fakeFingerprint(hashB),
      probeMetro: () => Promise.resolve('packager-status:running'),
      host: () => mismatchHost,
    });
    expect(result.ok).toBe(false);
    const byId = Object.fromEntries(result.checks.map((check) => [check.id, check]));
    expect(byId['disk-space']?.status).toBe('fail');
    expect(byId['disk-space']?.detail).toContain('2 GiB free (minimum 10 GiB)');
    expect(byId['fingerprint']?.status).toBe('fail');
    expect(byId['fingerprint']?.fix).toContain('--record');
    expect(byId['metro']?.status).toBe('fail');
    expect(byId['metro']?.detail).toContain('invalidates embedded Release');
    expect(byId['device-host']?.status).toBe('fail');
    expect(byId['device-host']?.detail).toContain('daemon compatibility');
  });
});

test('preflight supports EAS runner strategy and reports missing eas.json or expired SimLock lease', async () => {
  const easRepo = {
    ...nativeRepo,
    'factory/runners/spark.yaml': [
      'description: EAS runner.',
      'machine: spark',
      't3_environment: local',
      'workspace: worktree',
      'native_build:',
      '  strategy: eas',
      '  profile: development-simulator',
      'device_host:',
      '  kind: simlock',
      '',
    ].join('\n'),
  };
  await inRepo(easRepo, async (root) => {
    const expiredHost: DeviceHost = {
      name: 'pool',
      id: () => '/tmp/agent-device',
      device: () => ({ exitCode: 1, output: 'No active proxy device lease' }),
    };
    const lines: string[] = [];
    const code = await Preflight.nativePreflightCli(
      root,
      ['--platform', 'ios', '--device', '--json'],
      {
        fingerprintTool: fakeFingerprint(hashA),
        probeMetro: () => Promise.resolve(null),
        host: () => expiredHost,
        log: (line) => lines.push(line),
      },
    );
    expect(code).toBe(1);
    const parsed = JSON.parse(lines[0] ?? '{}') as {
      ok: boolean;
      checks: { id: string; status: string; detail: string; fix?: string }[];
    };
    expect(parsed.ok).toBe(false);
    expect(parsed.checks.find((c) => c.id === 'build-host')?.detail).toContain('eas.json');
    expect(parsed.checks.find((c) => c.id === 'device-host')?.fix).toContain('device_open');
  });
});

test('checkBuildHost blocks unsafe build_volume before running any ssh command', async () => {
  await inRepo(nativeRepo, async (root) => {
    const calls: ReadonlyArray<string>[] = [];
    const checks = await PreflightChecks.checkBuildHost(
      root,
      `${root}/apps/native`,
      {
        strategy: 'local-mac',
        buildVolume: '/Volumes/Dev; rm -rf /',
        minFreeGb: 10,
        deviceHostKind: 't3-code',
      },
      {
        root,
        machine,
        runner: {
          capture: (argv) => {
            calls.push(argv);
            return Promise.resolve({ code: 0, stdout: dfLine(20 * 1024 * 1024), stderr: '' });
          },
        },
      },
    );
    expect(calls).toEqual([]);
    expect(checks[0]?.status).toBe('fail');
    expect(checks[0]?.detail).toContain('Unsafe build volume');
  });
});

test('preflight respects factory.root and fails loudly on missing, ambiguous, or invalid runners', async () => {
  const customRootRepo = {
    'apps/native/package.json': nativeRepo['apps/native/package.json'],
    'apps/native/app.json': nativeRepo['apps/native/app.json'],
    'apps/native/native-fingerprint.json': nativeRepo['apps/native/native-fingerprint.json'],
    'clutch.yaml': 'schemaVersion: 1\nfactory:\n  root: custom-factory\n',
    'custom-factory/runners/alpha.yaml': [
      'description: Alpha.',
      'machine: alpha',
      't3_environment: local',
      'workspace: worktree',
      'native_build:',
      '  strategy: local-mac',
      '  min_free_gb: 10',
      'device_host:',
      '  kind: t3-code',
      '  min_free_gb: 18',
      '',
    ].join('\n'),
    'custom-factory/runners/beta.yaml': [
      'description: Beta.',
      'machine: beta',
      't3_environment: local',
      'workspace: worktree',
      'native_build:',
      '  strategy: bogus',
      'device_host:',
      '  kind: phone-farm',
      '',
    ].join('\n'),
  };
  await inRepo(customRootRepo, async (root) => {
    // Ambiguous when multiple runners exist without --runner.
    await expect(
      Preflight.runNativePreflight({
        root,
        machine,
        runner: fakeRunner(dfLine(25 * 1024 * 1024)),
        fingerprintTool: fakeFingerprint(hashA),
        probeMetro: () => Promise.resolve(null),
      }),
    ).rejects.toThrow('Multiple runner files exist');

    // Missing named runner fails loudly.
    await expect(
      Preflight.runNativePreflight({
        root,
        runnerName: 'missing',
        machine,
        runner: fakeRunner(dfLine(25 * 1024 * 1024)),
        fingerprintTool: fakeFingerprint(hashA),
        probeMetro: () => Promise.resolve(null),
      }),
    ).rejects.toThrow('No runner "missing"');

    // Invalid native_build.strategy fails loudly.
    await expect(
      Preflight.runNativePreflight({
        root,
        runnerName: 'beta',
        machine,
        runner: fakeRunner(dfLine(25 * 1024 * 1024)),
        fingerprintTool: fakeFingerprint(hashA),
        probeMetro: () => Promise.resolve(null),
      }),
    ).rejects.toThrow('invalid native_build.strategy');

    // Shared build host takes Math.max(native_build.min_free_gb=10, device_host.min_free_gb=18) = 18.
    const lowForDevice = await Preflight.runNativePreflight({
      root,
      runnerName: 'alpha',
      machine,
      runner: fakeRunner(dfLine(15 * 1024 * 1024)),
      fingerprintTool: fakeFingerprint(hashA),
      probeMetro: () => Promise.resolve(null),
    });
    expect(lowForDevice.ok).toBe(false);
    expect(lowForDevice.checks.find((c) => c.id === 'disk-space')?.detail).toContain(
      '15 GiB free (minimum 18 GiB)',
    );
  });
});

test('local device_host checks local disk and local simulator readiness without AGENT_DEVICE', async () => {
  const localRepo = {
    ...nativeRepo,
    'apps/native/eas.json': '{}',
    'factory/runners/spark.yaml': [
      'description: Local Mac.',
      'machine: laptop',
      't3_environment: local',
      'workspace: worktree',
      'native_build:',
      '  strategy: eas',
      'device_host:',
      '  kind: local',
      '  min_free_gb: 8',
      '',
    ].join('\n'),
  };
  await inRepo(localRepo, async (root) => {
    const calls: string[] = [];
    const runner: Pick<Runner, 'capture'> = {
      capture: (argv) => {
        calls.push(argv.join(' '));
        if (argv[0] === 'df') {
          return Promise.resolve({ code: 0, stdout: dfLine(12 * 1024 * 1024), stderr: '' });
        }
        return Promise.resolve({ code: 0, stdout: 'ok', stderr: '' });
      },
    };
    const result = await Preflight.runNativePreflight({
      root,
      platform: 'ios',
      requireDevice: true,
      env: {},
      runner,
      fingerprintTool: fakeFingerprint(hashA),
      probeMetro: () => Promise.resolve('packager-status:running'),
    });
    expect(result.ok).toBe(true);
    expect(result.checks.find((c) => c.id === 'disk-space')?.detail).toContain(
      '12 GiB free (minimum 8 GiB)',
    );
    expect(result.checks.find((c) => c.id === 'device-host')?.status).toBe('pass');
    expect(calls.some((cmd) => cmd.startsWith('xcrun simctl list'))).toBe(true);
  });
});

test('corrupt native-fingerprint.json returns fail check and --json always prints valid JSON on errors', async () => {
  await inRepo(
    {
      ...nativeRepo,
      'apps/native/native-fingerprint.json': '{not valid json',
    },
    async (root) => {
      const result = await Preflight.runNativePreflight({
        root,
        machine,
        runner: fakeRunner(dfLine(25 * 1024 * 1024)),
        fingerprintTool: fakeFingerprint(hashA),
        probeMetro: () => Promise.resolve(null),
      });
      expect(result.ok).toBe(false);
      expect(result.checks.find((c) => c.id === 'fingerprint')?.status).toBe('fail');
      expect(result.checks.find((c) => c.id === 'fingerprint')?.detail).toContain('malformed JSON');

      for (const badArgs of [
        ['--platform', 'windows', '--json'],
        ['--runner', 'does-not-exist', '--json'],
        ['--unknown-flag', '--json'],
      ]) {
        const lines: string[] = [];
        const code = await Preflight.nativePreflightCli(root, badArgs, {
          log: (line) => lines.push(line),
        });
        expect(code).toBe(1);
        const parsed = JSON.parse(lines[0] ?? '') as {
          ok: boolean;
          error?: string;
          checks: unknown[];
        };
        expect(parsed.ok).toBe(false);
        expect(typeof parsed.error).toBe('string');
        expect(parsed.checks).toEqual([]);
      }
    },
  );
});
