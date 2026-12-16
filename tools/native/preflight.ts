import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

import * as Apps from '@tools/apps';
import type { BuildConfiguration } from '@tools/native/build-identity';
import * as DeviceHost from '@tools/native/device-host';
import type { Platform } from '@tools/native/device-host';
import * as PreflightChecks from '@tools/native/preflight-checks';
import type {
  PreflightCheck,
  PreflightOptions,
  RunnerNativeConfig,
} from '@tools/native/preflight-checks';

const defaultMinFreeGb = 10;
const defaultMetroPort = 8081;
const runnerNamePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

async function defaultProbeMetro(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(1500) });
    return await response.text();
  } catch {
    return null;
  }
}

async function checkMetro(
  configuration: BuildConfiguration,
  options: PreflightOptions,
): Promise<PreflightCheck> {
  const port = options.metroPort ?? defaultMetroPort;
  const body = await (options.probeMetro ?? defaultProbeMetro)(`http://127.0.0.1:${port}/status`);
  const running = body !== null && body.includes('packager-status:running');
  if (configuration === 'Release') {
    return running
      ? {
          id: 'metro',
          status: 'fail',
          detail: `Metro is running on port ${port}, which invalidates embedded Release verification.`,
          fix: 'Stop Metro (`mise exec -- bun run dev --stop`) before building or verifying a Release app.',
        }
      : {
          id: 'metro',
          status: 'pass',
          detail: `Metro is stopped on port ${port} (required for embedded Release).`,
        };
  }
  if (running) {
    return { id: 'metro', status: 'pass', detail: `Metro is running on port ${port}.` };
  }
  return options.requireMetro
    ? {
        id: 'metro',
        status: 'fail',
        detail: `Metro is not running on port ${port}.`,
        fix: 'Start dev servers with `mise exec -- bun run dev` before launching a Debug journey.',
      }
    : {
        id: 'metro',
        status: 'warn',
        detail: `Metro is not running on port ${port} yet (start \`mise exec -- bun run dev\` before a Debug journey).`,
      };
}
const isPositiveInt = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1;

/** Reads `factory.root` from `clutch.yaml` if present, defaulting to `factory`. */
function factoryRootOf(root: string): string {
  const file = path.join(root, 'clutch.yaml');
  if (!existsSync(file)) {
    return 'factory';
  }
  let parsed: unknown;
  try {
    parsed = Bun.YAML.parse(readFileSync(file, 'utf-8'));
  } catch (error) {
    throw new DeviceHost.DeviceHostError(
      `clutch.yaml is not valid YAML: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  const factory =
    typeof parsed === 'object' && parsed !== null
      ? (parsed as { factory?: { root?: unknown } }).factory
      : undefined;
  return typeof factory?.root === 'string' && factory.root.trim() ? factory.root.trim() : 'factory';
}

function resolveRunnerFile(root: string, runnerName?: string): string | null {
  const runnersDir = path.join(root, factoryRootOf(root), 'runners');
  if (runnerName !== undefined) {
    if (!runnerNamePattern.test(runnerName)) {
      throw new DeviceHost.DeviceHostError(
        `The runner name "${runnerName}" must be lowercase kebab case, such as spark.`,
      );
    }
    const file = path.join(runnersDir, `${runnerName}.yaml`);
    if (!existsSync(file)) {
      throw new DeviceHost.DeviceHostError(
        `No runner "${runnerName}": ${path.relative(root, file)} does not exist.`,
      );
    }
    return file;
  }
  if (!existsSync(runnersDir)) {
    return null;
  }
  const files = readdirSync(runnersDir)
    .filter((name) => name.endsWith('.yaml'))
    .toSorted();
  if (files.length === 0) {
    return null;
  }
  if (files.length > 1) {
    const names = files.map((name) => name.slice(0, -'.yaml'.length));
    throw new DeviceHost.DeviceHostError(
      `Multiple runner files exist in ${path.relative(root, runnersDir)} (${names.join(', ')}). Pass --runner <name>.`,
    );
  }
  return files[0] ? path.join(runnersDir, files[0]) : null;
}

function optionalString(
  rel: string,
  field: string,
  value: unknown,
  pattern: RegExp,
  reason: string,
): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== 'string' || !pattern.test(value)) {
    throw new DeviceHost.DeviceHostError(`${rel}: invalid ${field} (${String(value)}). ${reason}`);
  }
  return value;
}

function optionalPositiveInt(rel: string, field: string, value: unknown): number | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (!isPositiveInt(value)) {
    throw new DeviceHost.DeviceHostError(`${rel}: ${field} must be a positive integer.`);
  }
  return value;
}

function parseNativeBuild(
  rel: string,
  raw: unknown,
): Pick<RunnerNativeConfig, 'strategy' | 'profile' | 'buildVolume' | 'minFreeGb'> {
  if (raw === undefined || raw === null) {
    return { strategy: 'local-mac', minFreeGb: defaultMinFreeGb };
  }
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    throw new DeviceHost.DeviceHostError(`${rel}: native_build must be an object.`);
  }
  const build = raw as {
    strategy?: unknown;
    profile?: unknown;
    build_volume?: unknown;
    min_free_gb?: unknown;
  };
  if (build.strategy !== 'eas' && build.strategy !== 'local-mac') {
    throw new DeviceHost.DeviceHostError(
      `${rel}: invalid native_build.strategy (${String(build.strategy)}). Expected "eas" or "local-mac".`,
    );
  }
  const profile = optionalString(
    rel,
    'native_build.profile',
    build.profile,
    /\S/u,
    'Expected a non-empty string.',
  );
  const buildVolume = optionalString(
    rel,
    'native_build.build_volume',
    build.build_volume,
    PreflightChecks.safeAbsolutePathPattern,
    'Expected an absolute path using only [A-Za-z0-9._/@-].',
  );
  const minFreeGb = optionalPositiveInt(rel, 'native_build.min_free_gb', build.min_free_gb);
  return {
    strategy: build.strategy,
    ...(profile === undefined ? {} : { profile }),
    ...(buildVolume === undefined ? {} : { buildVolume }),
    minFreeGb: minFreeGb ?? defaultMinFreeGb,
  };
}

function parseDeviceHost(
  rel: string,
  raw: unknown,
): Pick<RunnerNativeConfig, 'deviceHostKind' | 'deviceHostMinFreeGb'> {
  if (raw === undefined || raw === null) {
    return { deviceHostKind: 't3-code' };
  }
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    throw new DeviceHost.DeviceHostError(`${rel}: device_host must be an object.`);
  }
  const host = raw as { kind?: unknown; min_free_gb?: unknown };
  if (host.kind !== 'simlock' && host.kind !== 't3-code' && host.kind !== 'local') {
    throw new DeviceHost.DeviceHostError(
      `${rel}: invalid device_host.kind (${String(host.kind)}). Expected "simlock", "t3-code", or "local".`,
    );
  }
  if (
    host.min_free_gb !== undefined &&
    host.min_free_gb !== null &&
    !isPositiveInt(host.min_free_gb)
  ) {
    throw new DeviceHost.DeviceHostError(
      `${rel}: device_host.min_free_gb must be a positive integer.`,
    );
  }
  return {
    deviceHostKind: host.kind,
    ...(isPositiveInt(host.min_free_gb) ? { deviceHostMinFreeGb: host.min_free_gb } : {}),
  };
}

/** Reads `native_build` and `device_host` from `<factory.root>/runners/<name>.yaml` if present. */
function readRunnerNativeConfig(root: string, runnerName?: string): RunnerNativeConfig {
  const file = resolveRunnerFile(root, runnerName);
  if (!file) {
    return { strategy: 'local-mac', minFreeGb: defaultMinFreeGb, deviceHostKind: 't3-code' };
  }
  const rel = path.relative(root, file);
  let parsed: unknown;
  try {
    parsed = Bun.YAML.parse(readFileSync(file, 'utf-8'));
  } catch (error) {
    throw new DeviceHost.DeviceHostError(
      `${rel} is not valid YAML: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new DeviceHost.DeviceHostError(`${rel} must be a YAML object.`);
  }
  const record = parsed as { native_build?: unknown; device_host?: unknown };
  return {
    ...parseNativeBuild(rel, record.native_build),
    ...parseDeviceHost(rel, record.device_host),
  };
}

/** Runs all native preflight checks and returns structured results. */
export async function runNativePreflight(options: PreflightOptions): Promise<{
  readonly ok: boolean;
  readonly checks: ReadonlyArray<PreflightCheck>;
}> {
  const apps = Apps.nativeApps(options.root);
  if (apps.length === 0) {
    return { ok: true, checks: [] };
  }
  const app = options.app ?? apps[0];
  if (!app || !apps.includes(app)) {
    throw new DeviceHost.DeviceHostError(`Name one native app: ${apps.join(', ')}.`);
  }
  const platform: Platform = options.platform ?? 'ios';
  const configuration: BuildConfiguration = options.configuration ?? 'Debug';
  const appRoot = path.join(options.root, 'apps', app);
  const runnerConfig = readRunnerNativeConfig(options.root, options.runnerName);
  const checks: PreflightCheck[] = [
    ...(await PreflightChecks.checkBuildHost(options.root, appRoot, runnerConfig, options)),
    await PreflightChecks.checkFingerprint(options.root, appRoot, platform, options),
    await checkMetro(configuration, options),
  ];
  const deviceCheck = await PreflightChecks.checkDeviceHost(runnerConfig, platform, options);
  if (deviceCheck) {
    checks.push(deviceCheck);
  }
  return { ok: checks.every((check) => check.status !== 'fail'), checks };
}

function emitError(log: (line: string) => void, message: string, json: boolean): number {
  log(json ? JSON.stringify({ ok: false, error: message, checks: [] }, null, 2) : message);
  return 1;
}

/** CLI entry point for `bun run native:preflight`. */
export async function nativePreflightCli(
  root: string,
  args: string[],
  overrides: Partial<PreflightOptions> = {},
): Promise<number> {
  const log = overrides.log ?? console.log;
  const wantsJson = args.includes('--json');
  let values: {
    platform: string;
    configuration: string;
    runner?: string;
    'require-metro': boolean;
    device: boolean;
    json: boolean;
  };
  let positionals: string[];
  try {
    ({ values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: {
        platform: { type: 'string', default: 'ios' },
        configuration: { type: 'string', default: 'Debug' },
        runner: { type: 'string' },
        'require-metro': { type: 'boolean', default: false },
        device: { type: 'boolean', default: false },
        json: { type: 'boolean', default: false },
      },
    }));
  } catch (error) {
    return emitError(log, error instanceof Error ? error.message : String(error), wantsJson);
  }
  if (values.platform !== 'ios' && values.platform !== 'android') {
    return emitError(log, 'Pass --platform ios or --platform android.', values.json);
  }
  if (values.configuration !== 'Debug' && values.configuration !== 'Release') {
    return emitError(log, 'Pass --configuration Debug or --configuration Release.', values.json);
  }
  try {
    const result = await runNativePreflight({
      ...overrides,
      root,
      ...(positionals[0] ? { app: positionals[0] } : {}),
      platform: values.platform,
      configuration: values.configuration,
      ...(values.runner === undefined ? {} : { runnerName: values.runner }),
      requireMetro: values['require-metro'],
      requireDevice: values.device,
    });
    if (values.json) {
      log(JSON.stringify(result, null, 2));
    } else if (result.checks.length === 0) {
      log('No native app in this repository. Preflight skipped.');
    } else {
      for (const check of result.checks) {
        log(`[${check.status}] ${check.id}: ${check.detail}`);
        if (check.fix) {
          log(`  Fix: ${check.fix}`);
        }
      }
    }
    return result.ok ? 0 : 1;
  } catch (error) {
    return emitError(log, error instanceof Error ? error.message : String(error), values.json);
  }
}

if (import.meta.main) {
  process.exitCode = await nativePreflightCli(process.cwd(), process.argv.slice(2));
}
