import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import type { BuildConfiguration } from '@tools/native/build-identity';
import * as NativeBuildMachine from '@tools/native/build-machine';
import type { BuildMachine, Runner } from '@tools/native/build-machine';
import * as NativeDeviceHost from '@tools/native/device-host';
import type { DeviceHost, Platform } from '@tools/native/device-host';

/** Strict absolute path pattern safe to interpolate into remote shell commands. */
export const safeAbsolutePathPattern = /^\/[A-Za-z0-9._/@-]+$/u;
const recordName = 'native-fingerprint.json';

type PreflightFingerprintTool = {
  readonly create: (appRoot: string, platform: Platform) => Promise<{ readonly hash: string }>;
};

/** One check performed during native preflight. */
export type PreflightCheck = {
  readonly id: 'build-host' | 'disk-space' | 'fingerprint' | 'metro' | 'device-host';
  readonly status: 'pass' | 'warn' | 'fail';
  readonly detail: string;
  readonly fix?: string;
};

/** Declarative native routing read from `<factory.root>/runners/<name>.yaml`. */
export type RunnerNativeConfig = {
  readonly strategy: 'eas' | 'local-mac';
  readonly profile?: string;
  readonly buildVolume?: string;
  readonly minFreeGb: number;
  readonly deviceHostKind: 'simlock' | 't3-code' | 'local';
  readonly deviceHostMinFreeGb?: number;
};

export type PreflightOptions = {
  readonly root: string;
  readonly app?: string;
  readonly platform?: Platform;
  readonly configuration?: BuildConfiguration;
  readonly runnerName?: string;
  readonly requireMetro?: boolean;
  readonly requireDevice?: boolean;
  readonly metroPort?: number;
  readonly minFreeGb?: number;
  readonly env?: NodeJS.ProcessEnv;
  readonly runner?: Pick<Runner, 'capture'>;
  readonly machine?: () => BuildMachine;
  readonly fingerprintTool?: (appRoot: string) => Promise<PreflightFingerprintTool>;
  readonly probeMetro?: (url: string) => Promise<string | null>;
  readonly host?: () => DeviceHost;
  readonly log?: (line: string) => void;
};

const result = (
  id: PreflightCheck['id'],
  status: PreflightCheck['status'],
  detail: string,
  fix?: string,
): PreflightCheck => ({ id, status, detail, ...(fix ? { fix } : {}) });

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

async function defaultFingerprint(appRoot: string): Promise<PreflightFingerprintTool> {
  let entry: string;
  try {
    entry = Bun.resolveSync('@expo/fingerprint', appRoot);
  } catch (error) {
    throw new NativeDeviceHost.DeviceHostError(
      `${appRoot} cannot load @expo/fingerprint. Add it to the app's devDependencies at an exact version.`,
      { cause: error },
    );
  }
  const mod = await import(entry);
  return {
    create: (root, platform) => mod.createFingerprintAsync(root, { platforms: [platform] }),
  };
}

/** Parses POSIX `df -kP <path>` output into available GiB, or null when unparseable. */
export function parseDfAvailableGb(stdout: string): number | null {
  const data = stdout
    .trim()
    .split('\n')
    .findLast((line) => line.trim() !== '')
    ?.trim();
  const availableKb = data ? Number(data.split(/\s+/u)[3]) : Number.NaN;
  return Number.isFinite(availableKb) && availableKb >= 0
    ? Math.round((availableKb / (1024 * 1024)) * 10) / 10
    : null;
}

function diskSpaceCheck(
  label: string,
  freeGb: number | null,
  minFreeGb: number,
  fix: string,
): PreflightCheck {
  if (freeGb === null) {
    return result('disk-space', 'warn', `Could not parse free disk space for ${label}.`);
  }
  const detail = `${label} has ${freeGb} GiB free (minimum ${minFreeGb} GiB).`;
  return freeGb < minFreeGb
    ? result('disk-space', 'fail', detail, fix)
    : result('disk-space', 'pass', detail);
}

async function checkLocalDiskSpace(
  root: string,
  minFreeGb: number,
  runner: Pick<Runner, 'capture'>,
): Promise<PreflightCheck> {
  let probe: { code: number; stdout: string; stderr: string };
  try {
    probe = await runner.capture(['df', '-kP', root], { cwd: root });
  } catch (error) {
    return result(
      'disk-space',
      'fail',
      `Could not probe local disk space for ${root}: ${messageOf(error)}.`,
      'Ensure `df` is available and the workspace path exists.',
    );
  }
  if (probe.code !== 0) {
    const why = probe.stderr.trim() || `exit ${probe.code}`;
    const fix = 'Verify workspace volume health and run `df -kP .` locally.';
    return result('disk-space', 'fail', `Local disk check failed for ${root}: ${why}.`, fix);
  }
  return diskSpaceCheck(
    `Local device host (${root})`,
    parseDfAvailableGb(probe.stdout),
    minFreeGb,
    'Free local disk space before booting a simulator or emulator.',
  );
}

async function checkRemoteDiskSpace(
  root: string,
  machine: BuildMachine,
  volume: string,
  minFreeGb: number,
  runner: Pick<Runner, 'capture'>,
): Promise<PreflightCheck[]> {
  if (!safeAbsolutePathPattern.test(volume)) {
    const fix =
      'Set native_build.build_volume to an absolute path using only letters, digits, ".", "_", "/", "@" and "-".';
    return [result('build-host', 'fail', `Unsafe build volume path "${volume}".`, fix)];
  }
  const probe = await runner.capture(NativeBuildMachine.remote(machine.ssh, `df -kP "${volume}"`), {
    cwd: root,
  });
  if (probe.code !== 0) {
    const why = probe.stderr.trim() || `exit ${probe.code}`;
    const detail = `Build host ${machine.ssh} could not be reached or ${volume} does not exist: ${why}.`;
    const fix = `Verify \`ssh ${machine.ssh} true\` and ensure ${volume} is mounted on the build machine.`;
    return [result('build-host', 'fail', detail, fix)];
  }
  return [
    result('build-host', 'pass', `Build host ${machine.ssh} reachable.`),
    diskSpaceCheck(
      `Build volume ${volume} on ${machine.ssh}`,
      parseDfAvailableGb(probe.stdout),
      minFreeGb,
      `Free space under ${machine.root} (prune stale work/ or old artifacts/) or point build-machine.json root to an external volume.`,
    ),
  ];
}

async function checkEasBuildHost(
  root: string,
  appRoot: string,
  config: RunnerNativeConfig,
  runner: Pick<Runner, 'capture'>,
): Promise<PreflightCheck> {
  const easConfig = path.join(appRoot, 'eas.json');
  const rel = path.relative(root, easConfig);
  if (existsSync(easConfig)) {
    const cli = await runner.capture(['eas', '--version'], { cwd: appRoot });
    if (cli.code === 0) {
      return result(
        'build-host',
        'pass',
        `EAS ready (${cli.stdout.trim() || 'installed'}, ${rel} present).`,
      );
    }
    const why = cli.stderr.trim() || `exit ${cli.code}`;
    return result(
      'build-host',
      'fail',
      `EAS CLI is not available on PATH (${why}).`,
      'Install eas-cli (`bun add -g eas-cli`) or switch runner native_build.strategy to local-mac.',
    );
  }
  const profile = config.profile ?? 'development-simulator';
  return result(
    'build-host',
    'fail',
    `EAS build strategy is configured, but ${rel} is missing.`,
    `Create ${rel} with your EAS build profile (for example ${profile}).`,
  );
}

/** Checks EAS or local-mac build host reachability and build/device disk space. */
export async function checkBuildHost(
  root: string,
  appRoot: string,
  config: RunnerNativeConfig,
  options: PreflightOptions,
): Promise<PreflightCheck[]> {
  const runner = options.runner ?? NativeBuildMachine.spawnRunner;
  const localDisk = config.deviceHostKind === 'local' ? config.deviceHostMinFreeGb : undefined;
  if (config.strategy === 'eas') {
    const checks = [await checkEasBuildHost(root, appRoot, config, runner)];
    if (localDisk !== undefined) {
      checks.push(await checkLocalDiskSpace(root, localDisk, runner));
    }
    return checks;
  }
  let machine: BuildMachine;
  try {
    machine = (options.machine ?? NativeBuildMachine.buildMachineOf)(options.env);
  } catch (error) {
    const fix =
      'Write ~/.config/clutch/build-machine.json with { "ssh": "<host>", "root": "<absolute folder>" }.';
    return [result('build-host', 'fail', messageOf(error), fix)];
  }
  const sharedMinFreeGb =
    config.deviceHostKind !== 'local' && config.deviceHostMinFreeGb !== undefined
      ? Math.max(config.minFreeGb, config.deviceHostMinFreeGb)
      : config.minFreeGb;
  const checks = await checkRemoteDiskSpace(
    root,
    machine,
    config.buildVolume ?? machine.root,
    options.minFreeGb ?? sharedMinFreeGb,
    runner,
  );
  if (localDisk !== undefined) {
    checks.push(await checkLocalDiskSpace(root, localDisk, runner));
  }
  return checks;
}

/** Verifies committed `native-fingerprint.json` matches current native inputs. */
export async function checkFingerprint(
  root: string,
  appRoot: string,
  platform: Platform,
  options: PreflightOptions,
): Promise<PreflightCheck> {
  const file = path.join(appRoot, recordName);
  const rel = path.relative(root, file);
  const recordFix = `Run \`mise exec -- bun run native:build --platform ${platform} --record\` and commit ${rel}.`;
  if (!existsSync(file)) {
    return result('fingerprint', 'fail', `${rel} is missing.`, recordFix);
  }
  let recorded: Partial<Record<Platform, { readonly hash?: unknown }>>;
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, 'utf-8'));
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      throw new Error('expected a JSON object');
    }
    recorded = parsed as Partial<Record<Platform, { readonly hash?: unknown }>>;
  } catch (error) {
    return result(
      'fingerprint',
      'fail',
      `${rel} is corrupt or malformed JSON (${messageOf(error)}).`,
      `Regenerate ${rel} with \`mise exec -- bun run native:build --platform ${platform} --record\` and commit it.`,
    );
  }
  const savedHash = recorded[platform]?.hash;
  if (typeof savedHash !== 'string' || !savedHash) {
    return result(
      'fingerprint',
      'fail',
      `${rel} has no recorded ${platform} fingerprint.`,
      recordFix,
    );
  }
  const tool = await (options.fingerprintTool ?? defaultFingerprint)(appRoot);
  const current = await tool.create(appRoot, platform);
  if (current.hash !== savedHash) {
    const detail = `${rel} is stale for ${platform} (recorded ${savedHash.slice(0, 8)}, current ${current.hash.slice(0, 8)}).`;
    const fix = `Commit native changes and run \`mise exec -- bun run native:build --platform ${platform} --record\` before launching a build.`;
    return result('fingerprint', 'fail', detail, fix);
  }
  return result(
    'fingerprint',
    'pass',
    `${rel} matches current ${platform} fingerprint (${current.hash.slice(0, 8)}).`,
  );
}

async function checkLocalDeviceHost(
  platform: Platform,
  options: PreflightOptions,
): Promise<PreflightCheck> {
  const runner = options.runner ?? NativeBuildMachine.spawnRunner;
  const cmd =
    platform === 'ios' ? ['xcrun', 'simctl', 'list', 'devices', 'available'] : ['adb', 'devices'];
  const tool = platform === 'ios' ? 'Xcode command line tools' : 'Android platform-tools (adb)';
  const fix = `Install ${tool} or switch device_host.kind to t3-code or simlock.`;
  try {
    const probe = await runner.capture(cmd, { cwd: options.root });
    if (probe.code !== 0) {
      const why = probe.stderr.trim() || probe.stdout.trim() || 'command failed';
      return result(
        'device-host',
        'fail',
        `Local ${platform} device check failed (exit ${probe.code}): ${why}.`,
        fix,
      );
    }
    return result(
      'device-host',
      'pass',
      `Local device host (${platform}) is ready (no AGENT_DEVICE pool lease required).`,
    );
  } catch (error) {
    return result(
      'device-host',
      'fail',
      `Local ${platform} device tooling (${cmd[0]}) is unavailable: ${messageOf(error)}.`,
      fix,
    );
  }
}

function classifyPoolFailure(
  kind: RunnerNativeConfig['deviceHostKind'],
  exitCode: number,
  out: string,
): PreflightCheck {
  if (/protocol|rpc|version|daemon/iu.test(out)) {
    return result(
      'device-host',
      'fail',
      `Device daemon compatibility check failed (${kind}): ${out}`,
      'Align the local agent-device client version with the host daemon, or re-open the lease through T3 Code device_open or SimLock.',
    );
  }
  if (/no active|lease|closed/iu.test(out)) {
    return result(
      'device-host',
      'fail',
      `The leased device session is no longer active: ${out}`,
      'Open a fresh lease with device_open (never stop an app with `agent-device close <app>`, which ends the lease).',
    );
  }
  return result(
    'device-host',
    'fail',
    `Device host probe failed (exit ${exitCode}): ${out}`,
    'Check T3 Code device_list or SimLock status and re-open the device.',
  );
}

/** Checks local simulator/emulator readiness or SimLock / T3 Code device lease health. */
export function checkDeviceHost(
  config: RunnerNativeConfig,
  platform: Platform,
  options: PreflightOptions,
): Promise<PreflightCheck | null> | PreflightCheck | null {
  if (config.deviceHostKind === 'local') {
    return options.requireDevice ? checkLocalDeviceHost(platform, options) : null;
  }
  const env = options.env ?? process.env;
  if (!options.requireDevice && !env['AGENT_DEVICE']?.trim()) {
    return null;
  }
  let host: DeviceHost;
  try {
    host = options.host ? options.host() : NativeDeviceHost.poolHost({ env });
    if (!options.host) {
      NativeDeviceHost.agentDeviceOf(env);
    }
  } catch (error) {
    const provider = config.deviceHostKind === 'simlock' ? 'SimLock' : 'T3 Code device_open';
    return result(
      'device-host',
      'fail',
      messageOf(error),
      `Open a device with ${provider} and pass AGENT_DEVICE=<path>.`,
    );
  }
  const probe = host.device(['devices', '--json']);
  return probe.exitCode === 0
    ? result('device-host', 'pass', `Device host (${config.deviceHostKind}) responded cleanly.`)
    : classifyPoolFailure(config.deviceHostKind, probe.exitCode, probe.output.trim());
}
