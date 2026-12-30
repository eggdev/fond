import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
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
import * as BundleInspect from '@tools/native/native-bundle-inspect';
import type { ExportRunner } from '@tools/native/native-bundle-inspect';

/**
 * Deterministic `<25s` native iOS + Android JS bundle, native fingerprint, and
 * Maestro journey compilation gate with a fail-closed Zero-Work Guard.
 */

const platforms: ReadonlyArray<Platform> = ['ios', 'android'];
const minBundleBytes = 64 * 1024;
const shaPattern = /^[0-9a-f]{40}$/u;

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

function isJourneyData(value: unknown): value is JourneyData {
  return BundleInspect.isRecord(value) && Array.isArray(value['steps']);
}

/** `hermes-compiler` omits ARM64 Linux `hermesc`; full `expo export` needs `--no-bytecode` there. */
export function needsNoBytecode(
  platformName: string = process.platform,
  arch: string = process.arch,
): boolean {
  return platformName === 'linux' && arch === 'arm64';
}

async function checkFingerprints(
  root: string,
  app: string,
  appRoot: string,
  loadTool: (dir: string) => Promise<FingerprintTool>,
): Promise<string[]> {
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
  if (!BundleInspect.isRecord(parsed)) {
    return [`${relRecord}: expected a JSON object keyed by platform.`];
  }
  const problems: string[] = [];
  const tool = await loadTool(appRoot);
  for (const platform of platforms) {
    if (!Build.appIdOfApp(root, app, platform)) {
      continue;
    }
    const entry = parsed[platform];
    const recordedHash =
      BundleInspect.isRecord(entry) && typeof entry['hash'] === 'string' ? entry['hash'] : '';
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

function targetsNative(root: string, journey: Journeys.Journey): boolean {
  const fullPath = path.join(root, journey.file);
  if (journey.platform !== 'native' || !existsSync(fullPath)) {
    return false;
  }
  const declared = Journeys.fieldOf(
    Journeys.headerOf(readFileSync(fullPath, 'utf-8')),
    'Actor and platform',
  );
  return declared ? /\bnative\b/iu.test(declared) : false;
}

async function compileOneMaestroFlow(
  root: string,
  journey: Journeys.Journey,
  appId: string,
  scheme: string | undefined,
): Promise<string> {
  if (!Journeys.isDataJourney(journey)) {
    return readFileSync(path.join(root, journey.file), 'utf-8');
  }
  const previous = process.env['JOURNEY_COMPILE'];
  process.env['JOURNEY_COMPILE'] = '1';
  try {
    const loaded: unknown = await import(path.join(root, journey.file));
    const candidates = BundleInspect.isRecord(loaded)
      ? Object.values(loaded).filter(isJourneyData)
      : [];
    const [only] = candidates;
    if (candidates.length !== 1 || !only) {
      throw new Error(`expected 1 exported journey(), found ${candidates.length}`);
    }
    return toMaestro(only, appId, scheme ? { scheme } : {}).flow;
  } finally {
    if (previous === undefined) {
      delete process.env['JOURNEY_COMPILE'];
    } else {
      process.env['JOURNEY_COMPILE'] = previous;
    }
  }
}

async function verifyMaestroFlows(
  root: string,
  app: string,
  requireWork: boolean,
): Promise<{ readonly problems: string[]; readonly flows: number }> {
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
  const expoSection =
    BundleInspect.isRecord(rawConfig) && BundleInspect.isRecord(rawConfig['expo'])
      ? rawConfig['expo']
      : {};
  const scheme = typeof expoSection['scheme'] === 'string' ? expoSection['scheme'] : undefined;

  const problems: string[] = [];
  let flows = 0;
  for (const journey of nativeJourneys) {
    try {
      const yamlText = await compileOneMaestroFlow(root, journey, appId, scheme);
      const deviceParts = FlowParts.flowOf(yamlText).parts.filter((part) => part.kind === 'device');
      if (deviceParts.length === 0) {
        problems.push(`${journey.file}: compiled Maestro flow has 0 device step parts.`);
      } else {
        flows += 1;
      }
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
) {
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
      const inspected = BundleInspect.inspectExportOutput(
        app,
        appRoot,
        outDir,
        activePlatforms,
        context.minBytes,
      );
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
        `apps/${app}: bundle export failed (exit ${exported.exitCode}):\n${exported.stderr}`,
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
    exportBundles = BundleInspect.defaultExportRunner,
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
