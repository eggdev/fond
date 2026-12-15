import { expect, test } from 'bun:test';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dir, '../..');

/** Lints a fake repository with `repo-components/no-fixtures` alone, and lists `file` for each finding. */
async function lint(files: Record<string, string>): Promise<string[]> {
  const directory = await mkdtemp(path.join(tmpdir(), 'no-fixtures-'));
  try {
    for (const [name, source] of Object.entries({
      'package.json': '{ "workspaces": ["apps/*", "features/*", "packages/*"] }',
      '.oxlintrc.json': JSON.stringify({
        plugins: [],
        jsPlugins: [
          {
            name: 'repo-components',
            specifier: path.join(import.meta.dir, 'component-policy.mjs'),
          },
        ],
        rules: { 'repo-components/no-fixtures': 'error' },
      }),
      ...files,
    })) {
      await mkdir(path.dirname(path.join(directory, name)), { recursive: true });
      await writeFile(path.join(directory, name), source);
    }
    const run = Bun.spawnSync([
      path.resolve(root, 'node_modules/.bin/oxlint'),
      '-c',
      path.join(directory, '.oxlintrc.json'),
      '--format',
      'json',
      ...['apps', 'features', 'packages'].map((folder) => path.join(directory, folder)),
    ]);
    return JSON.parse(run.stdout.toString())
      .diagnostics.map((item: { filename: string }) =>
        path.relative(directory, path.resolve(item.filename)),
      )
      .toSorted();
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

test('no-fixtures lets tests, the gallery, journeys and fixtures load sample data, and nothing else', async () => {
  const load =
    "import { app } from '@repo/design-system/fixtures/agent-apps';\nexport const diary = app('diary');\n";
  expect(
    await lint({
      'packages/design-system/fixtures/agent-apps.ts': 'export const app = (id) => id;\n',
      'packages/design-system/fixtures/more.ts': load,
      'packages/design-system/ui/web/block-agent-gallery.ts': load,
      'packages/design-system/ui/web/block-agent-gallery.test.ts': load,
      'packages/application/ui/gallery-agents.ts': load,
      'apps/web/src/gallery-block-agent-gallery.ts': load,
      'apps/web/src/app.ts': load,
      'features/notes/web/notes-screen.ts':
        "export const later = () => import('@repo/design-system/fixtures/agent-apps');\n",
      'features/notes/journeys/notes.journey.ts': load,
      'packages/journeys/testing/seed.ts': load,
    }),
  ).toEqual([
    'apps/web/src/app.ts',
    'features/notes/web/notes-screen.ts',
    'packages/design-system/ui/web/block-agent-gallery.ts',
  ]);
});
