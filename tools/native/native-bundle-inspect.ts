import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

import type { Platform } from '@tools/native/device-host';

export type ExportRunner = (
  appRoot: string,
  outDir: string,
  platformsToExport: ReadonlyArray<Platform>,
) => { readonly exitCode: number; readonly stderr: string };

export function isRecord(value: unknown): value is globalThis.Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function resolvePackageSubpath(pkgDir: string, subpath: string, platform: Platform): string | null {
  const base = path.resolve(pkgDir, subpath);
  const exts = [
    `.${platform}.js`,
    `.${platform}.ts`,
    `.${platform}.tsx`,
    '.native.js',
    '.native.ts',
    '.native.tsx',
    '.js',
    '.ts',
    '.tsx',
    '.mjs',
    '.cjs',
    '.json',
  ];
  for (const suffix of ['', ...exts, ...exts.map((ext) => `/index${ext}`)]) {
    const candidate = `${base}${suffix}`;
    if (existsSync(candidate) && statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
}

/** Resolves an external React Native, Expo, or asset specifier left in a production pre-bundle. */
function resolveExternalImport(
  appRoot: string,
  specifier: string,
  platform: Platform,
): string | null {
  if (specifier.startsWith('.') || path.isAbsolute(specifier)) {
    return resolvePackageSubpath(appRoot, specifier, platform);
  }
  try {
    return Bun.resolveSync(specifier, appRoot);
  } catch {
    // Fall back to React Native platform-suffixed file lookup inside the package folder.
  }
  const req = createRequire(path.join(appRoot, 'package.json'));
  const parts = specifier.split('/');
  const pkgName = specifier.startsWith('@')
    ? `${parts[0] ?? ''}/${parts[1] ?? ''}`
    : (parts[0] ?? '');
  if (!pkgName) {
    return null;
  }
  let pkgJsonPath: string;
  try {
    pkgJsonPath = req.resolve(`${pkgName}/package.json`);
  } catch {
    return null;
  }
  const pkgDir = path.dirname(pkgJsonPath);
  const subpath = specifier.slice(pkgName.length).replace(/^\//u, '');
  if (!subpath) {
    const rawPkg: unknown = JSON.parse(readFileSync(pkgJsonPath, 'utf-8'));
    let entry = 'index.js';
    if (isRecord(rawPkg) && typeof rawPkg['react-native'] === 'string') {
      entry = rawPkg['react-native'];
    } else if (isRecord(rawPkg) && typeof rawPkg['main'] === 'string') {
      entry = rawPkg['main'];
    }
    return resolvePackageSubpath(pkgDir, entry, platform);
  }
  return resolvePackageSubpath(pkgDir, subpath, platform);
}

const prebundleScript = [
  'import { existsSync } from "node:fs";',
  'import path from "node:path";',
  'const configPath = ["metro.config.ts", "metro.config.js", "metro.config.mjs", "metro.config.cjs"]',
  '  .map((name) => path.join(process.cwd(), name))',
  '  .find((candidate) => existsSync(candidate));',
  'if (!configPath) throw new Error("No metro.config.* found in native app root.");',
  'const loaded = await import(configPath);',
  'await (loaded.default ?? loaded);',
].join('\n');

export const defaultExportRunner: ExportRunner = (appRoot, outDir, platformsToExport) => {
  const cacheDir = path.join(appRoot, 'node_modules/.cache/@effect/ui-native');
  rmSync(cacheDir, { recursive: true, force: true });
  const child = Bun.spawnSync([process.execPath, '-e', prebundleScript], {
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
  if (child.exitCode !== 0) {
    return {
      exitCode: child.exitCode,
      stderr: `${child.stdout.toString()}\n${child.stderr.toString()}`.trim(),
    };
  }
  const fileMetadata: globalThis.Record<string, { bundle: string; assets: never[] }> = {};
  for (const platform of platformsToExport) {
    const built = path.join(cacheDir, `main.${platform}.js`);
    if (!existsSync(built)) {
      return { exitCode: 1, stderr: `NativeMetro wrote no pre-bundle at ${built}.` };
    }
    const rel = `_expo/static/js/${platform}/main.js`;
    const dest = path.join(outDir, rel);
    mkdirSync(path.dirname(dest), { recursive: true });
    copyFileSync(built, dest);
    fileMetadata[platform] = { bundle: rel, assets: [] };
  }
  writeFileSync(
    path.join(outDir, 'metadata.json'),
    JSON.stringify({ version: 0, bundler: 'metro', fileMetadata }),
  );
  return { exitCode: 0, stderr: '' };
};

function verifyJsBundleContents(
  app: string,
  appRoot: string,
  platform: Platform,
  relBundle: string,
  content: string,
): string[] {
  if (content.includes('__loadBundleAsync(')) {
    return [
      `apps/${app}: exported ${platform} bundle ${relBundle} contains lazy __loadBundleAsync calls, which fail without Expo's runtime loader.`,
    ];
  }
  const problems: string[] = [];
  const transpiler = new Bun.Transpiler({ loader: 'js' });
  let imports: ReadonlyArray<{ readonly path: string }>;
  try {
    ({ imports } = transpiler.scan(content));
  } catch (error) {
    return [
      `apps/${app}: exported ${platform} bundle ${relBundle} has invalid JavaScript syntax (${error instanceof Error ? error.message : String(error)}).`,
    ];
  }
  for (const item of imports) {
    if (item.path.startsWith('@effect/ui-native/__asset__/')) {
      continue;
    }
    if (resolveExternalImport(appRoot, item.path, platform) === null) {
      problems.push(
        `apps/${app}: ${platform} bundle ${relBundle} imports unresolved external module "${item.path}".`,
      );
    }
  }
  return problems;
}

export function inspectExportOutput(
  app: string,
  appRoot: string,
  outDir: string,
  expectedPlatforms: ReadonlyArray<Platform>,
  minBytes: number,
): { readonly problems: string[]; readonly bundles: number } {
  const metaPath = path.join(outDir, 'metadata.json');
  if (!existsSync(metaPath)) {
    return {
      problems: [`apps/${app}: bundle export wrote no metadata.json in its output directory.`],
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
    return { problems: [`apps/${app}: metadata.json is missing Metro fileMetadata.`], bundles: 0 };
  }
  const { fileMetadata } = raw;
  const problems: string[] = [];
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
    const jsProblems = bundlePath.endsWith('.js')
      ? verifyJsBundleContents(app, appRoot, platform, relBundle, readFileSync(bundlePath, 'utf-8'))
      : [];
    problems.push(...jsProblems);
    if (jsProblems.length === 0) {
      bundles += 1;
    }
  }
  return { problems, bundles };
}
