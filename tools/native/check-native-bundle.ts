import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';

import type { JourneyData } from '@repo/journeys/types/steps';
import * as Apps from '@tools/apps';
import * as CheckBase from '@tools/check-base';
import * as PathsMjs from '@tools/hooks/paths.mjs';
import * as FlowParts from '@tools/journeys/flow-parts';
import * as Journeys from '@tools/journeys/journeys';
import { toMaestro } from '@tools/journeys/maestro';
import * as Build from '@tools/native/build';
import type { FingerprintTool } from '@tools/native/build';
import type { Platform } from '@tools/native/device-host';

/**
 * Deterministic native iOS + Android JS bundle, native fingerprint, and Maestro
 * journey compilation gate with a fail-closed Zero-Work Guard.
 *
 * Runs inside the required PR `validate` job on `spark-ci-pool` and inside
 * `.github/workflows/ship-ios.yml` so a broken native JS bundle, lazy-chunk
 * loader leak, unrecorded native fingerprint change, or broken native Maestro
 * journey can never merge to `main`.
 */

const platforms: ReadonlyArray<Platform> = ['ios', 'android'];
const minBundleBytes = 64 * 1024;
const shaPattern = /^[0-9a-f]{40}$/u;

export type ExportRunner = (
  appRoot: string,
  outDir: string,
  platformsToExport: ReadonlyArray<Platform>,
) => { readonly exitCode: number; readonly stderr: string };

export type NativeBundleCheckOptions = {
  readonly root: string;
  readonly changed?: boolean;
  readonly base?: string;
  readonly requireWork?: boolean;
  readonly verifyMaestro?: boolean;
  readonly minBytes?: number;
  readonly fingerprintTool?: (appRoot: string) => Promise<FingerprintTool>;
  readonly exportBundles?: ExportRunner;
  readonly log?: (line: string) => void;
};

export type NativeBundleCheckResult = {
  readonly skipped: boolean;
  readonly verifiedApps: number;
  readonly verifiedBundles: number;
  readonly verifiedFlows: number;
  readonly problems: ReadonlyArray<string>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isJourneyData(value: unknown): value is JourneyData {
  return isRecord(value) && Array.isArray(value['steps']);
}

/**
 * `hermes-compiler` ships `hermesc` for x86_64 Linux and macOS, not ARM64 Linux.
 * On ARM64 Linux (`spark-ci-pool`), pass `--no-bytecode` so Metro + Vite verify
 * the full production JS bundle without invoking an x86_64 ELF binary; on macOS
 * and x86_64 Linux, compile Hermes `.hbc` bytecode as well.
 */
export function needsNoBytecode(
  platformName: string = process.platform,
  arch: string = process.arch,
): boolean {
  return platformName === 'linux' && arch === 'arm64';
}

const defaultExportRunner: ExportRunner = (appRoot, outDir, platformsToExport) => {
  const args = ['x', 'expo', 'export'];
  for (const platform of platformsToExport) {
    args.push('--platform', platform);
  }
  if (needsNoBytecode()) {
    args.push('--no-bytecode');
  }
  args.push('--output-dir', outDir);
  const child = Bun.spawnSync([process.execPath, ...args], {
    cwd: appRoot,
    env: {
      ...process.env,
      CI: '1',
      NODE_ENV: 'production',
      EXPO_NO_TELEMETRY: '1',
      EXPO_NO_TYPESCRIPT_SETUP: '1',
    },
    stdout: 'pipe',
    stderr: 'pipe',
  });
  return {
    exitCode: child.exitCode,
    stderr: `${child.stdout.toString()}\n${child.stderr.toString()}`.trim(),
  };
};

async function checkFingerprints(
  root: string,
  app: string,
  appRoot: string,
  loadTool: (dir: string) => Promise<FingerprintTool>,
): Promise<string[]> {
  const problems: string[] = [];
  const recordPath = path.join(appRoot, Build.recordName);
  const relRecord = path.relative(root, recordPath);
  if (!existsSync(recordPath)) {
    return [
      `${relRecord}: missing tracked native fingerprint record. Run \`mise exec -- bun run native:build --record\`.`,
    ];
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(recordPath, 'utf-8'));
  } catch (error) {
    return [
      `${relRecord}: invalid JSON (${error instanceof Error ? error.message : String(error)}).`,
    ];
  }
  if (!isRecord(parsed)) {
    return [`${relRecord}: expected a JSON object keyed by platform.`];
  }
  const tool = await loadTool(appRoot);
  for (const platform of platforms) {
    if (!Build.appIdOfApp(root, app, platform)) {
      continue;
    }
    const entry = parsed[platform];
    const recordedHash = isRecord(entry) && typeof entry['hash'] === 'string' ? entry['hash'] : '';
    if (!shaPattern.test(recordedHash)) {
      problems.push(
        `${relRecord}: missing 40-char ${platform} fingerprint hash. Run \`mise exec -- bun run native:build --record\`.`,
      );
      continue;
    }
    const live = await tool.create(appRoot, platform);
    if (live.hash !== recordedHash) {
      problems.push(
        `${relRecord}: ${platform} fingerprint drifted (recorded ${recordedHash.slice(0, 12)}, live ${live.hash.slice(0, 12)}). Run \`mise exec -- bun run native:build --record\` and commit ${relRecord}.`,
      );
    }
  }
  return problems;
}

function inspectExportOutput(
  app: string,
  outDir: string,
  expectedPlatforms: ReadonlyArray<Platform>,
  minBytes: number,
): { readonly problems: string[]; readonly bundles: number } {
  const problems: string[] = [];
  const metaPath = path.join(outDir, 'metadata.json');
  if (!existsSync(metaPath)) {
    return {
      problems: [`apps/${app}: \`expo export\` wrote no metadata.json in its output directory.`],
      bundles: 0,
    };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(metaPath, 'utf-8'));
  } catch (error) {
    return {
      problems: [
        `apps/${app}: metadata.json is not valid JSON (${error instanceof Error ? error.message : String(error)}).`,
      ],
      bundles: 0,
    };
  }
  if (!isRecord(raw) || raw['bundler'] !== 'metro' || !isRecord(raw['fileMetadata'])) {
    return {
      problems: [`apps/${app}: metadata.json is missing Metro fileMetadata.`],
      bundles: 0,
    };
  }
  const { fileMetadata } = raw;
  let bundles = 0;
  for (const platform of expectedPlatforms) {
    const entry = fileMetadata[platform];
    const relBundle =
      isRecord(entry) && typeof entry['bundle'] === 'string' ? entry['bundle'] : undefined;
    if (!relBundle) {
      problems.push(`apps/${app}: metadata.json lists no ${platform} bundle.`);
      continue;
    }
    const bundlePath = path.join(outDir, relBundle);
    if (!existsSync(bundlePath)) {
      problems.push(`apps/${app}: exported ${platform} bundle ${relBundle} does not exist.`);
      continue;
    }
    const { size } = statSync(bundlePath);
    if (size < minBytes) {
      problems.push(
        `apps/${app}: exported ${platform} bundle ${relBundle} is ${size} bytes, below minimum ${minBytes} bytes.`,
      );
      continue;
    }
    if (bundlePath.endsWith('.js')) {
      const content = readFileSync(bundlePath, 'utf-8');
      if (content.includes('__loadBundleAsync(')) {
        problems.push(
          `apps/${app}: exported ${platform} bundle ${relBundle} contains lazy __loadBundleAsync calls, which fail without Expo's runtime loader.`,
        );
        continue;
      }
    }
    bundles += 1;
  }
  return { problems, bundles };
}

function targetsNative(root: string, journey: Journeys.Journey): boolean {
  if (journey.platform !== 'native') {
    return false;
  }
  const fullPath = path.join(root, journey.file);
  if (!existsSync(fullPath)) {
    return false;
  }
  const header = Journeys.headerOf(readFileSync(fullPath, 'utf-8'));
  const declared = Journeys.fieldOf(header, 'Actor and platform');
  return declared ? /\bnative\b/iu.test(declared) : false;
}

async function verifyMaestroFlows(
  root: string,
  app: string,
  requireWork: boolean,
): Promise<{ readonly problems: string[]; readonly flows: number }> {
  const problems: string[] = [];
  const nativeJourneys = Journeys.journeys(root).filter((item) => targetsNative(root, item));
  if (nativeJourneys.length === 0) {
    return {
      problems: requireWork
        ? ['Zero-Work Guard: no native journey found to verify Maestro compilation.']
        : [],
      flows: 0,
    };
  }
  const appId = Build.appIdOfApp(root, app, 'ios') ?? Build.appIdOfApp(root, app, 'android');
  if (!appId) {
    return {
      problems: [`apps/${app}/app.json declares neither ios.bundleIdentifier nor android.package.`],
      flows: 0,
    };
  }
  const appJsonPath = path.join(root, 'apps', app, 'app.json');
  const rawConfig: unknown = existsSync(appJsonPath)
    ? JSON.parse(readFileSync(appJsonPath, 'utf-8'))
    : undefined;
  const expoSection = isRecord(rawConfig) && isRecord(rawConfig['expo']) ? rawConfig['expo'] : {};
  const scheme = typeof expoSection['scheme'] === 'string' ? expoSection['scheme'] : undefined;

  let flows = 0;
  for (const journey of nativeJourneys) {
    try {
      let yamlText: string;
      if (Journeys.isDataJourney(journey)) {
        const previous = process.env['JOURNEY_COMPILE'];
        process.env['JOURNEY_COMPILE'] = '1';
        try {
          const loaded: unknown = await import(path.join(root, journey.file));
          const candidates = isRecord(loaded) ? Object.values(loaded).filter(isJourneyData) : [];
          const [only] = candidates;
          if (candidates.length !== 1 || !only) {
            problems.push(
              `${journey.file}: expected 1 exported journey(), found ${candidates.length}.`,
            );
            continue;
          }
          yamlText = toMaestro(only, appId, scheme ? { scheme } : {}).flow;
        } finally {
          if (previous === undefined) {
            delete process.env['JOURNEY_COMPILE'];
          } else {
            process.env['JOURNEY_COMPILE'] = previous;
          }
        }
      } else {
        yamlText = readFileSync(path.join(root, journey.file), 'utf-8');
      }
      const parsedFlow = FlowParts.flowOf(yamlText);
      const deviceParts = parsedFlow.parts.filter((part) => part.kind === 'device');
      if (deviceParts.length === 0) {
        problems.push(`${journey.file}: compiled Maestro flow has 0 device step parts.`);
        continue;
      }
      flows += 1;
    } catch (error) {
      problems.push(
        `${journey.file}: failed Maestro compilation (${error instanceof Error ? error.message : String(error)}).`,
      );
    }
  }
  return { problems, flows };
}

function shouldSkipForDocsOnly(root: string, base: string | undefined): boolean {
  const resolvedBase = CheckBase.findBase(root, base ?? process.env['CHECK_BASE']);
  const files = resolvedBase ? CheckBase.changedFiles(root, resolvedBase) : null;
  return files !== null && files.every(PathsMjs.isDocsOnly);
}

type SingleAppVerification = {
  readonly verifiedApp: number;
  readonly verifiedBundles: number;
  readonly verifiedFlows: number;
  readonly problems: ReadonlyArray<string>;
};

async function verifySingleNativeApp(
  app: string,
  context: {
    readonly root: string;
    readonly requireWork: boolean;
    readonly verifyMaestro: boolean;
    readonly minBytes: number;
    readonly fingerprintTool: (appRoot: string) => Promise<FingerprintTool>;
    readonly exportBundles: ExportRunner;
    readonly log: (line: string) => void;
  },
): Promise<SingleAppVerification> {
  const appRoot = path.join(context.root, 'apps', app);
  const activePlatforms = platforms.filter((platform) =>
    Boolean(Build.appIdOfApp(context.root, app, platform)),
  );
  if (activePlatforms.length === 0) {
    return {
      verifiedApp: 0,
      verifiedBundles: 0,
      verifiedFlows: 0,
      problems: [
        `apps/${app}/app.json declares no ios.bundleIdentifier or android.package to bundle.`,
      ],
    };
  }

  const problems = await checkFingerprints(context.root, app, appRoot, context.fingerprintTool);
  let verifiedApp = 0;
  let verifiedBundles = 0;

  const outDir = mkdtempSync(path.join(tmpdir(), `fond-native-bundle-${app}-`));
  try {
    const started = performance.now();
    const exported = context.exportBundles(appRoot, outDir, activePlatforms);
    if (exported.exitCode === 0) {
      const inspected = inspectExportOutput(app, outDir, activePlatforms, context.minBytes);
      problems.push(...inspected.problems);
      verifiedBundles += inspected.bundles;
      if (inspected.problems.length === 0 && inspected.bundles === activePlatforms.length) {
        verifiedApp = 1;
        const elapsed = ((performance.now() - started) / 1000).toFixed(1);
        context.log(
          `Verified apps/${app} native bundles (${activePlatforms.join(', ')}) in ${elapsed}s.`,
        );
      }
    } else {
      problems.push(
        `apps/${app}: \`expo export\` failed (exit ${exported.exitCode}):\n${exported.stderr}`,
      );
    }
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }

  let verifiedFlows = 0;
  if (context.verifyMaestro) {
    const maestro = await verifyMaestroFlows(context.root, app, context.requireWork);
    problems.push(...maestro.problems);
    verifiedFlows += maestro.flows;
  }

  return { verifiedApp, verifiedBundles, verifiedFlows, problems };
}

function zeroWorkProblems(
  requireWork: boolean,
  verifyMaestro: boolean,
  verifiedApps: number,
  verifiedBundles: number,
  verifiedFlows: number,
): string[] {
  if (!requireWork) {
    return [];
  }
  const problems: string[] = [];
  if (verifiedApps === 0 || verifiedBundles < 2) {
    problems.push(
      `Zero-Work Guard: expected iOS and Android bundles to be verified, got ${verifiedBundles} bundle(s) across ${verifiedApps} app(s).`,
    );
  }
  if (verifyMaestro && verifiedFlows === 0) {
    problems.push('Zero-Work Guard: expected at least 1 compiled native Maestro flow, got 0.');
  }
  return problems;
}

export async function checkNativeBundle(
  options: NativeBundleCheckOptions,
): Promise<NativeBundleCheckResult> {
  const {
    root,
    changed = false,
    requireWork = false,
    verifyMaestro = true,
    minBytes = minBundleBytes,
    fingerprintTool = Build.expoFingerprint,
    exportBundles = defaultExportRunner,
    log = console.log,
  } = options;

  if (changed && shouldSkipForDocsOnly(root, options.base)) {
    log('Native bundle check: docs-only or empty diff; skipping native bundle export.');
    return { skipped: true, verifiedApps: 0, verifiedBundles: 0, verifiedFlows: 0, problems: [] };
  }

  const apps = Apps.nativeApps(root);
  if (apps.length === 0) {
    return {
      skipped: false,
      verifiedApps: 0,
      verifiedBundles: 0,
      verifiedFlows: 0,
      problems: requireWork
        ? ['Zero-Work Guard: expected at least one native app under apps/, found 0.']
        : [],
    };
  }

  const problems: string[] = [];
  let verifiedApps = 0;
  let verifiedBundles = 0;
  let verifiedFlows = 0;

  for (const app of apps) {
    const one = await verifySingleNativeApp(app, {
      root,
      requireWork,
      verifyMaestro,
      minBytes,
      fingerprintTool,
      exportBundles,
      log,
    });
    verifiedApps += one.verifiedApp;
    verifiedBundles += one.verifiedBundles;
    verifiedFlows += one.verifiedFlows;
    problems.push(...one.problems);
  }

  if (problems.length === 0) {
    problems.push(
      ...zeroWorkProblems(requireWork, verifyMaestro, verifiedApps, verifiedBundles, verifiedFlows),
    );
  }

  return { skipped: false, verifiedApps, verifiedBundles, verifiedFlows, problems };
}

if (import.meta.main) {
  const { values } = parseArgs({
    args: process.argv.slice(2),
    options: {
      changed: { type: 'boolean', default: false },
      base: { type: 'string' },
      'require-work': { type: 'boolean', default: false },
      'verify-maestro': { type: 'boolean', default: true },
    },
  });
  const result = await checkNativeBundle({
    root: process.cwd(),
    changed: values.changed,
    ...(values.base === undefined ? {} : { base: values.base }),
    requireWork: values['require-work'],
    verifyMaestro: values['verify-maestro'],
  });
  if (result.problems.length > 0) {
    console.error(
      [
        `Native bundle verification failed (${result.problems.length}):`,
        '',
        ...result.problems,
      ].join('\n'),
    );
    process.exitCode = 1;
  } else if (!result.skipped) {
    console.log(
      `Native bundle gate passed: ${result.verifiedBundles} platform bundle(s), ${result.verifiedFlows} Maestro flow(s) verified.`,
    );
  }
}
