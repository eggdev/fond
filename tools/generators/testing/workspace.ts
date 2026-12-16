import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import type { Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import * as Journeys from '@tools/journeys/journeys';

export const root = path.resolve(import.meta.dir, '../../..');

/** A tree with the files that the generators read from a real workspace. */
export async function workspace(): Promise<Tree> {
  const tree = createTreeWithEmptyWorkspace();
  for (const file of [
    'docs/contributing/architecture/primitives.yaml',
    'oxlint.config.ts',
    'packages/application/ui/routes.ts',
    'packages/application/package.json',
    'apps/web/src/app.ts',
    'apps/web/package.json',
    'apps/web/vite.config.ts',
    'apps/native/src/app.ts',
    'apps/native/package.json',
    'apps/api/package.json',
    // The baseline holds the old lint findings of the copied app files, as in a project.
    '.clutch/design-baseline.json',
  ]) {
    tree.write(file, await readFile(path.join(root, file), 'utf-8'));
  }
  // The lint plugins find the repository root by its workspaces, and read its baseline there.
  const manifest = JSON.parse(tree.read('package.json', 'utf-8') ?? '{}');
  tree.write(
    'package.json',
    JSON.stringify({ ...manifest, workspaces: ['apps/*', 'features/*', 'packages/*'] }, null, 2),
  );
  tree.write(Journeys.verificationFile, JSON.stringify({ name: 'acme', flows: {} }));
  for (const name of ['effect', '@effect/ui-native', 'vitest', 'flow-remove-types', 'sucrase']) {
    tree.write(`node_modules/${name}/package.json`, JSON.stringify({ version: '1.0.0' }));
  }
  return tree;
}

/**
 * Writes each created or changed source file of the tree into a new folder in
 * `parent`, then runs `check` there. A folder in the repository reads its aliases.
 */
export async function inFolder<T>(
  tree: Tree,
  check: (folder: string) => Promise<T> | T,
  parent = tmpdir(),
): Promise<T> {
  await mkdir(parent, { recursive: true });
  const folder = await mkdtemp(path.join(parent, 'generated-'));
  try {
    for (const change of tree.listChanges()) {
      if (change.type !== 'DELETE' && !change.path.startsWith('node_modules/')) {
        await mkdir(path.join(folder, path.dirname(change.path)), { recursive: true });
        await writeFile(path.join(folder, change.path), change.content ?? '');
      }
    }
    return await check(folder);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

/** Each oxlint diagnostic in the generated source files, as `path rule`, with the real config. */
export function lintFolder(folder: string): string[] {
  const run = Bun.spawnSync([
    path.join(root, 'node_modules/.bin/oxlint'),
    '-c',
    path.join(root, 'oxlint.config.ts'),
    '--format',
    'json',
    path.join(folder, 'packages'),
    path.join(folder, 'features'),
    path.join(folder, 'apps'),
  ]);
  const result = JSON.parse(run.stdout.toString());
  return result.diagnostics.map(
    (item: { code: string; filename: string }) =>
      `${path.relative(folder, item.filename)} ${item.code}`,
  );
}

/**
 * Typechecks one generated package against the real contract code. The
 * package's files are written into a fresh folder under `.data/`, and the
 * `@repo/*` paths reach the repository's packages, so the generated code
 * meets the real helpers. It lists each `error TS` block of the output, so an
 * empty list means the package compiles.
 */
export async function typeErrorsOf(
  tree: Tree,
  packageName: string,
  tier: 'packages' | 'features' = 'packages',
): Promise<string[]> {
  // A fresh checkout has no `.data/` yet.
  await mkdir(path.join(root, '.data'), { recursive: true });
  const folder = await mkdtemp(path.join(root, '.data', 'generated-types-'));
  try {
    for (const change of tree.listChanges()) {
      if (change.type !== 'DELETE' && change.path.startsWith(`${tier}/${packageName}/`)) {
        await mkdir(path.join(folder, path.dirname(change.path)), { recursive: true });
        await writeFile(path.join(folder, change.path), change.content ?? '');
      }
    }
    const routes = tree.read('packages/application/ui/routes.ts', 'utf-8');
    if (routes !== null) {
      await mkdir(path.join(folder, 'packages/application/ui'), { recursive: true });
      await writeFile(path.join(folder, 'packages/application/ui/routes.ts'), routes);
    }
    await writeFile(
      path.join(folder, 'tsconfig.json'),
      JSON.stringify({
        extends: path.join(root, 'tsconfig.base.json'),
        compilerOptions: {
          noEmit: true,
          composite: false,
          emitDeclarationOnly: false,
          declarationMap: false,
          exactOptionalPropertyTypes: true,
          types: ['node'],
          lib: ['es2024', 'dom', 'dom.iterable'],
          paths: {
            [`@repo/${packageName}/*`]: [path.join(folder, `${tier}/${packageName}/*`)],
            '@repo/application/ui/routes': [path.join(folder, 'packages/application/ui/routes.ts')],
            '@repo/*': [path.join(root, 'packages/*')],
            [`@features/${packageName}/*`]: [path.join(folder, `${tier}/${packageName}/*`)],
            '@features/*': [path.join(root, 'features/*')],
          },
        },
        include: [`${tier}/${packageName}/**/*.ts`, `${tier}/${packageName}/**/*.tsx`],
        exclude: [
          `${tier}/${packageName}/**/*.test.ts`,
          `${tier}/${packageName}/**/*.test.tsx`,
          `${tier}/${packageName}/journeys/**`,
        ],
      }),
    );
    const run = Bun.spawnSync([
      path.join(root, 'node_modules/.bin/tsrs'),
      '-p',
      path.join(folder, 'tsconfig.json'),
      // Plain output: colors would split the `error TS` text that this helper reads.
      '--pretty',
      'false',
    ]);
    return run.stdout
      .toString()
      .split(/\n(?=\S)/u)
      .filter((block) => block.includes('error TS'));
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
