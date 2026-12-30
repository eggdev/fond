import { expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { checkPlatformParity } from '@tools/check-platform-parity';

function writeFile(file: string, content: string): void {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content, 'utf-8');
}

function makeTempWorkspace(): { readonly root: string; readonly cleanup: () => void } {
  const root = mkdtempSync(path.join(tmpdir(), 'fond-parity-'));
  writeFile(
    path.join(root, 'apps/web/package.json'),
    JSON.stringify({ dependencies: { '@features/workout': 'workspace:*' } }),
  );
  writeFile(
    path.join(root, 'apps/native/package.json'),
    JSON.stringify({ dependencies: { '@features/workout': 'workspace:*' } }),
  );
  writeFile(path.join(root, 'features/workout/web/view.ts'), 'export const web = 1;\n');
  writeFile(path.join(root, 'features/workout/native/view.ts'), 'export const native = 1;\n');
  return { root, cleanup: () => rmSync(root, { recursive: true, force: true }) };
}

test('passes when web and native features and feature PR changes match', () => {
  const env = makeTempWorkspace();
  try {
    const problems = checkPlatformParity(
      env.root,
      ['features/workout/web/view.ts', 'features/workout/native/view.ts'],
      null,
      { commitSubjects: ['feat(workout): add stage'], addedFiles: [] },
    );
    expect(problems).toEqual([]);
  } finally {
    env.cleanup();
  }
});

test('blocks web-only feature PRs and newly added web feature modules without native changes', () => {
  const env = makeTempWorkspace();
  try {
    const webFeat = checkPlatformParity(env.root, ['features/workout/web/view.ts'], null, {
      commitSubjects: ['feat(workout): harvest 3D athlete'],
      addedFiles: [],
    });
    expect(webFeat.some((line) => line.includes('Never ship web-only feature PRs'))).toBe(true);

    writeFile(path.join(env.root, 'features/workout/web/art-stage.ts'), 'export const s = 1;\n');
    const newWeb = checkPlatformParity(env.root, ['features/workout/web/art-stage.ts'], null, {
      commitSubjects: ['chore(workout): add art stage'],
      branch: 'fond/art-stage',
      addedFiles: ['features/workout/web/art-stage.ts'],
    });
    expect(newWeb.some((line) => line.includes('New web feature module(s)'))).toBe(true);
  } finally {
    env.cleanup();
  }
});

test('allows targeted web bugfixes while blocking web-only app features and unmatched manifests', () => {
  const env = makeTempWorkspace();
  try {
    const webFix = checkPlatformParity(env.root, ['features/workout/web/view.ts'], null, {
      commitSubjects: ['fix(workout): stabilize tablet CLS'],
      branch: 'fond/cls-fix',
      addedFiles: [],
    });
    expect(webFix).toEqual([]);

    const webAppFeat = checkPlatformParity(env.root, ['apps/web/src/routes/workout.ts'], null, {
      commitSubjects: ['feat(workout): add web route'],
      branch: 'feat/web-route',
      addedFiles: [],
    });
    expect(webAppFeat.some((line) => line.includes('apps/web/src/'))).toBe(true);

    writeFile(
      path.join(env.root, 'apps/web/package.json'),
      JSON.stringify({
        dependencies: { '@features/workout': 'workspace:*', '@features/nutrition': 'workspace:*' },
      }),
    );
    const missingNative = checkPlatformParity(env.root, []);
    expect(missingNative.some((line) => line.includes('@features/nutrition'))).toBe(true);
  } finally {
    env.cleanup();
  }
});
