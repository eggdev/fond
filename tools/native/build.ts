import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

import * as Apps from '@tools/apps';
import type { BuildConfiguration } from '@tools/native/build-identity';
import * as BuildMachine from '@tools/native/build-machine';
import type { BuildRequest } from '@tools/native/build-machine';
import * as NativeDeviceHost from '@tools/native/device-host';
import type { DeviceHost, Platform } from '@tools/native/device-host';
import * as Preflight from '@tools/native/preflight';
import type { PreflightCheck, PreflightOptions } from '@tools/native/preflight-checks';

/**
 * `mise exec -- bun run native:build` finds or makes the native build of a
 * native fingerprint, and with `--install` puts it on the opened device. The
 * fingerprint is a hash of each input that goes into the native binary: native
 * folders, config plugins and native dependencies. Each app commits the
 * fingerprint of its last build in `native-fingerprint.json`, so a review sees
 * a native change. See docs/contributing/setup/native.md#native-builds.
 */
export const recordName = 'native-fingerprint.json';

export type Fingerprint = {
  readonly hash: string;
  readonly sources: ReadonlyArray<{ readonly id?: string; readonly filePath?: string }>;
};

/** The call of `@expo/fingerprint` that `native:build` uses. */
export type FingerprintTool = {
  readonly create: (
    appRoot: string,
    platform: Platform,
    environment?: Readonly<Record<string, string>>,
  ) => Promise<Fingerprint>;
};

type Recorded = Partial<Record<Platform, Fingerprint>>;

const platforms: ReadonlyArray<Platform> = ['ios', 'android'];

/**
 * The app ID that one native app declares in its app.json: `expo.ios.bundleIdentifier`
 * for iOS, or `expo.android.package` for Android. It is undefined when the app
 * declares none. The reach rule and the native journeys both read it here.
 */
export function appIdOfApp(root: string, app: string, platform: Platform): string | undefined {
  const config = path.join(root, 'apps', app, 'app.json');
  if (!existsSync(config)) {
    return undefined;
  }
  const { expo } = JSON.parse(readFileSync(config, 'utf-8')) as {
    expo?: { ios?: { bundleIdentifier?: string }; android?: { package?: string } };
  };
  const id = platform === 'ios' ? expo?.ios?.bundleIdentifier : expo?.android?.package;
  return id || undefined;
}

/** Whether at least one native app declares an app ID for the platform. */
export function declaresAppId(root: string, platform: Platform): boolean {
  return Apps.nativeApps(root).some((app) => Boolean(appIdOfApp(root, app, platform)));
}

/**
 * Loads `@expo/fingerprint` from the native app. The template's app lists it in
 * its devDependencies, so the lookup starts from that app's folder.
 */
export async function expoFingerprint(appRoot: string): Promise<FingerprintTool> {
  let entry: string;
  try {
    entry = Bun.resolveSync('@expo/fingerprint', appRoot);
  } catch {
    throw new NativeDeviceHost.DeviceHostError(
      `${appRoot} cannot load @expo/fingerprint. Add it to the app's devDependencies at an exact version. See docs/contributing/setup/native.md#native-builds.`,
    );
  }
  const fingerprint = await import(entry);
  return {
    create: async (root, platform, environment) => {
      if (!environment) {
        return fingerprint.createFingerprintAsync(root, { platforms: [platform] });
      }
      const child = Bun.spawn(
        [
          process.execPath,
          '-e',
          'const tool = await import(Bun.resolveSync("@expo/fingerprint", process.cwd())); console.log(JSON.stringify(await tool.createFingerprintAsync(process.cwd(), {platforms:[process.argv[1]]})));',
          platform,
        ],
        { cwd: root, env: { ...process.env, ...environment }, stdout: 'pipe', stderr: 'pipe' },
      );
      const [output, error, code] = await Promise.all([
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
        child.exited,
      ]);
      if (code !== 0) {
        throw new NativeDeviceHost.DeviceHostError(`Fingerprint failed: ${error.trim()}`);
      }
      return JSON.parse(output.trim().split('\n').at(-1) ?? '') as Fingerprint;
    },
  };
}

/** The ids of the sources that differ between two fingerprints. */
function changedSources(before: Fingerprint, after: Fingerprint): string[] {
  const key = (source: Fingerprint['sources'][number]) =>
    source.id ?? source.filePath ?? JSON.stringify(source);
  const all = (fingerprint: Fingerprint) =>
    new Set(fingerprint.sources.map((source) => JSON.stringify(source)));
  const old = all(before);
  const now = all(after);
  return [
    ...new Set([
      ...before.sources.filter((source) => !now.has(JSON.stringify(source))).map(key),
      ...after.sources.filter((source) => !old.has(JSON.stringify(source))).map(key),
    ]),
  ].toSorted();
}

export type BuildOptions = {
  readonly root: string;
  readonly args: string[];
  readonly host?: DeviceHost;
  readonly tool?: (appRoot: string) => Promise<FingerprintTool>;
  /** Finds or makes the build, and returns the path of the app on this machine. */
  readonly build?: (request: BuildRequest) => Promise<string>;
  /** Optional preflight override used when `--preflight` is passed. */
  readonly preflight?: (
    options: PreflightOptions,
  ) => Promise<{ readonly ok: boolean; readonly checks: ReadonlyArray<PreflightCheck> }>;
  readonly log?: (line: string) => void;
};

const usage =
  'Usage: mise exec -- bun run native:build [app] --platform <ios|android> [--configuration Debug|Release] [--api-origin <origin>] [--runner <name>] [--preflight] [--install | --record]';

type Target = {
  app: string;
  platforms: Platform[];
  record: boolean;
  install: boolean;
  preflight: boolean;
  runnerName?: string;
  configuration: BuildConfiguration;
  apiOrigin?: string;
};

/** The app and platforms that the arguments name, or a refusal to log. */
function targetOf(root: string, args: string[]): Target | string {
  let parsed;
  try {
    parsed = parseArgs({
      args,
      allowPositionals: true,
      options: {
        platform: { type: 'string' },
        configuration: { type: 'string', default: 'Debug' },
        'api-origin': { type: 'string' },
        runner: { type: 'string' },
        preflight: { type: 'boolean', default: false },
        record: { type: 'boolean', default: false },
        install: { type: 'boolean', default: false },
      },
    });
  } catch (error) {
    return `${(error as Error).message} ${usage}`;
  }
  const { values, positionals } = parsed;
  if (!['Debug', 'Release'].includes(values.configuration)) {
    return usage;
  }
  if (values.configuration === 'Release' && !values['api-origin']) {
    return `Release requires --api-origin. ${usage}`;
  }
  if (values.record && values.configuration === 'Release') {
    return 'Record default native inputs without --configuration Release; Release identity is recorded with its artifact.';
  }
  const apps = Apps.nativeApps(root);
  const app = positionals[0] ?? (apps.length === 1 ? apps[0] : undefined);
  if (!app || !apps.includes(app)) {
    return `Name one native app: ${apps.join(', ')}. ${usage}`;
  }
  const chosen = platforms.filter((platform) => !values.platform || values.platform === platform);
  if (chosen.length === 0 || (!values.record && chosen.length !== 1)) {
    return `Pass --platform ios or --platform android. ${usage}`;
  }
  return {
    app,
    platforms: chosen,
    record: values.record,
    install: values.install,
    preflight: values.preflight,
    ...(values.runner === undefined ? {} : { runnerName: values.runner }),
    configuration: values.configuration as BuildConfiguration,
    ...(values['api-origin'] ? { apiOrigin: values['api-origin'] } : {}),
  };
}

type Run = {
  readonly target: Target;
  readonly appRoot: string;
  readonly relative: string;
  readonly recorded: Recorded;
  readonly tool: FingerprintTool;
  readonly save: (next: Recorded) => void;
  readonly log: (line: string) => void;
};

async function record(run: Run): Promise<number> {
  const next = { ...run.recorded };
  for (const platform of run.target.platforms) {
    next[platform] = await run.tool.create(run.appRoot, platform);
  }
  run.save(next);
  run.log(
    `Recorded the ${run.target.platforms.join(' and ')} fingerprint in ${run.relative}. Commit it.`,
  );
  return 0;
}

async function runBuildPreflight(
  run: Run,
  platform: Platform,
  options: BuildOptions,
): Promise<boolean> {
  const explicitHost = options.host;
  const preflight = await (options.preflight ?? Preflight.runNativePreflight)({
    root: options.root,
    app: run.target.app,
    platform,
    configuration: run.target.configuration,
    ...(run.target.runnerName ? { runnerName: run.target.runnerName } : {}),
    requireDevice: run.target.install,
    ...(options.tool ? { fingerprintTool: options.tool } : {}),
    ...(explicitHost ? { host: () => explicitHost } : {}),
    log: run.log,
  });
  if (preflight.ok) {
    return true;
  }
  for (const check of preflight.checks) {
    if (check.status === 'fail') {
      run.log(`[fail] ${check.id}: ${check.detail}`);
      if (check.fix) {
        run.log(`  Fix: ${check.fix}`);
      }
    }
  }
  return false;
}

async function buildAndInstall(
  run: Run,
  options: BuildOptions,
  host: () => DeviceHost,
): Promise<number> {
  const { log, relative } = run;
  const [platform] = run.target.platforms;
  if (platform === undefined) {
    throw new NativeDeviceHost.DeviceHostError('A build needs a platform.');
  }
  if (run.target.preflight && !(await runBuildPreflight(run, platform, options))) {
    return 1;
  }
  // A missing device refuses before the build, which can take minutes.
  const device = run.target.install ? host() : undefined;
  device?.id();
  const after = await run.tool.create(
    run.appRoot,
    platform,
    run.target.configuration === 'Release'
      ? { NODE_ENV: 'production', EXPO_PUBLIC_API_ORIGIN: run.target.apiOrigin ?? '' }
      : undefined,
  );
  const app = await (options.build ?? BuildMachine.findOrMakeBuild)({
    root: options.root,
    app: run.target.app,
    platform,
    fingerprint: after.hash,
    ...(run.target.configuration === 'Release'
      ? {
          configuration: run.target.configuration,
          ...(run.target.apiOrigin ? { apiOrigin: run.target.apiOrigin } : {}),
        }
      : {}),
    log,
  });
  const before = run.recorded[platform];
  if (run.target.configuration !== 'Release' && before?.hash !== after.hash) {
    if (before) {
      log(`The ${platform} native fingerprint changed. Changed sources:`);
      for (const source of changedSources(before, after).slice(0, 20)) {
        log(`  ${source}`);
      }
    }
    run.save({ ...run.recorded, [platform]: after });
    log(`Commit ${relative} with the native change that caused the build.`);
  }
  const short = after.hash.slice(0, 8);
  log(`The ${platform} build of fingerprint ${short} is at ${path.relative(options.root, app)}.`);
  if (device) {
    NativeDeviceHost.install(device, app);
    const identityFile = path.join(app, '..', 'build.json');
    const identity =
      run.target.configuration === 'Release'
        ? JSON.parse(readFileSync(identityFile, 'utf-8'))
        : undefined;
    NativeDeviceHost.recordInstalled(options.root, device, after.hash, identity);
    log(`Installed the build of fingerprint ${short} on ${NativeDeviceHost.deviceName(device)}.`);
  }
  return 0;
}

/**
 * Runs `native:build` and returns the exit code. A repository with no native
 * app exits 0: there is nothing to build, so a CI step that calls it passes.
 */
export async function nativeBuild(options: BuildOptions): Promise<number> {
  const log = options.log ?? console.log;
  if (Apps.nativeApps(options.root).length === 0) {
    log('No native app in this repository. Nothing to build.');
    return 0;
  }
  const target = targetOf(options.root, options.args);
  if (typeof target === 'string') {
    log(target);
    return 1;
  }
  const appRoot = path.join(options.root, 'apps', target.app);
  const recordFile = path.join(appRoot, recordName);
  try {
    const run: Run = {
      target,
      appRoot,
      relative: path.relative(options.root, recordFile),
      recorded: existsSync(recordFile) ? JSON.parse(readFileSync(recordFile, 'utf-8')) : {},
      tool: await (options.tool ?? expoFingerprint)(appRoot),
      save: (next) => writeFileSync(recordFile, `${JSON.stringify(next, null, 2)}\n`),
      log,
    };
    if (target.record) {
      return await record(run);
    }
    return await buildAndInstall(run, options, () => options.host ?? NativeDeviceHost.deviceHost());
  } catch (error) {
    if (!(error instanceof NativeDeviceHost.DeviceHostError)) {
      throw error;
    }
    log(error.message);
    return 1;
  }
}

if (import.meta.main) {
  process.exitCode = await nativeBuild({ root: process.cwd(), args: process.argv.slice(2) });
}
