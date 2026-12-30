import { expect, test } from 'bun:test';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import type { FingerprintTool } from '@tools/native/build';
import * as CheckNativeBundle from '@tools/native/check-native-bundle';
import { inRepo } from '@tools/testing/in-repo';

const validHash = 'a'.repeat(40);
const driftedHash = 'b'.repeat(40);

const fakeFingerprintTool =
  (hash = validHash) =>
  (): Promise<FingerprintTool> =>
    Promise.resolve({
      create: () => Promise.resolve({ hash, sources: [] }),
    });

function baseRepoFiles(recordedHash = validHash): Record<string, string> {
  return {
    'apps/native/package.json': JSON.stringify({
      name: 'native',
      dependencies: { expo: '58.1.0', 'react-native': '0.88.1' },
    }),
    'apps/native/app.json': JSON.stringify({
      expo: {
        name: 'Fond',
        slug: 'fond',
        scheme: 'fond',
        ios: { bundleIdentifier: 'dev.eggdev.fond' },
        android: { package: 'dev.eggdev.fond' },
      },
    }),
    'apps/native/native-fingerprint.json': JSON.stringify({
      ios: { hash: recordedHash, sources: [] },
      android: { hash: recordedHash, sources: [] },
    }),
    'features/workout/journeys/smoke.journey.ts': [
      '/**',
      ' * Actor and platform: the dev actor, web and native',
      ' */',
      'export const smoke = {',
      "  title: 'smoke native flow',",
      '  steps: [',
      "    { do: 'open', path: '/' },",
      "    { do: 'see', target: { kind: 'heading', name: 'Today', level: 1 } },",
      '  ],',
      '};',
      '',
    ].join('\n'),
  };
}

function writeHealthyExport(outDir: string, bundleBody = 'globalThis.__FOND_READY__ = true;\n') {
  mkdirSync(path.join(outDir, '_expo/static/js/ios'), { recursive: true });
  mkdirSync(path.join(outDir, '_expo/static/js/android'), { recursive: true });
  const payload = `${bundleBody}${'/'.repeat(2048)}\n`;
  writeFileSync(path.join(outDir, '_expo/static/js/ios/main-1.js'), payload);
  writeFileSync(path.join(outDir, '_expo/static/js/android/main-1.js'), payload);
  writeFileSync(
    path.join(outDir, 'metadata.json'),
    JSON.stringify({
      version: 0,
      bundler: 'metro',
      fileMetadata: {
        ios: { bundle: '_expo/static/js/ios/main-1.js', assets: [] },
        android: { bundle: '_expo/static/js/android/main-1.js', assets: [] },
      },
    }),
  );
}

test('needsNoBytecode disables hermesc only on Linux ARM64 where hermes-compiler ships x86_64 binaries', () => {
  expect(CheckNativeBundle.needsNoBytecode('linux', 'arm64')).toBe(true);
  expect(CheckNativeBundle.needsNoBytecode('linux', 'x64')).toBe(false);
  expect(CheckNativeBundle.needsNoBytecode('darwin', 'arm64')).toBe(false);
});

test('passes when iOS + Android bundles, native fingerprints, and Maestro flows all verify', async () => {
  await inRepo(baseRepoFiles(), async (root) => {
    const result = await CheckNativeBundle.checkNativeBundle({
      root,
      requireWork: true,
      verifyMaestro: true,
      minBytes: 1024,
      fingerprintTool: fakeFingerprintTool(validHash),
      exportBundles: (_, outDir) => {
        writeHealthyExport(outDir);
        return { exitCode: 0, stderr: '' };
      },
      log: () => {},
    });
    expect(result.problems).toEqual([]);
    expect(result.verifiedApps).toBe(1);
    expect(result.verifiedBundles).toBe(2);
    expect(result.verifiedFlows).toBe(1);
  });
});

test('Zero-Work Guard fails closed when no native app exists under --require-work', async () => {
  await inRepo({ 'apps/web/package.json': JSON.stringify({ name: 'web' }) }, async (root) => {
    const result = await CheckNativeBundle.checkNativeBundle({
      root,
      requireWork: true,
      log: () => {},
    });
    expect(result.verifiedApps).toBe(0);
    expect(result.problems).toEqual([
      'Zero-Work Guard: expected at least one native app under apps/, found 0.',
    ]);
  });
});

test('fails closed when native-fingerprint.json drifts from live native inputs', async () => {
  await inRepo(baseRepoFiles(validHash), async (root) => {
    const result = await CheckNativeBundle.checkNativeBundle({
      root,
      requireWork: true,
      verifyMaestro: true,
      minBytes: 1024,
      fingerprintTool: fakeFingerprintTool(driftedHash),
      exportBundles: (_, outDir) => {
        writeHealthyExport(outDir);
        return { exitCode: 0, stderr: '' };
      },
      log: () => {},
    });
    expect(result.problems).toHaveLength(2);
    expect(result.problems[0]).toContain('ios fingerprint drifted');
    expect(result.problems[1]).toContain('android fingerprint drifted');
  });
});

test('fails closed when exported JS bundle leaks lazy __loadBundleAsync calls or unresolved external modules', async () => {
  await inRepo(baseRepoFiles(), async (root) => {
    const lazyLeak = await CheckNativeBundle.checkNativeBundle({
      root,
      requireWork: true,
      verifyMaestro: false,
      minBytes: 1024,
      fingerprintTool: fakeFingerprintTool(validHash),
      exportBundles: (_, outDir) => {
        writeHealthyExport(outDir, 'globalThis.__loadBundleAsync("chunk.js");\n');
        return { exitCode: 0, stderr: '' };
      },
      log: () => {},
    });
    expect(lazyLeak.problems).toHaveLength(2);
    expect(lazyLeak.problems[0]).toContain('__loadBundleAsync');

    const unresolvedExternal = await CheckNativeBundle.checkNativeBundle({
      root,
      requireWork: true,
      verifyMaestro: false,
      minBytes: 1024,
      fingerprintTool: fakeFingerprintTool(validHash),
      exportBundles: (_, outDir) => {
        writeHealthyExport(outDir, 'import "@nonexistent-native-pkg/missing";\n');
        return { exitCode: 0, stderr: '' };
      },
      log: () => {},
    });
    expect(unresolvedExternal.problems).toHaveLength(2);
    expect(unresolvedExternal.problems[0]).toContain('unresolved external module');
  });
});
