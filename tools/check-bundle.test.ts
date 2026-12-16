import { expect, test } from 'bun:test';
import path from 'node:path';

import * as CheckBundle from '@tools/check-bundle';
import { inRepo } from '@tools/testing/in-repo';

const budget = 391;
const count = (dist: string) => CheckBundle.bundleProblems(dist, budget);

const manifest = JSON.stringify({
  'virtual:entry': {
    file: 'assets/entry.js',
    isEntry: true,
    imports: ['_vendor.js'],
    dynamicImports: ['../../packages/sync/runtime/transport.ts'],
  },
  '_vendor.js': { file: 'assets/vendor.js' },
  'app/notes.tsx': { file: 'assets/notes.js', imports: ['_vendor.js'] },
  '../../packages/sync/runtime/transport.ts': { file: 'assets/transport.js' },
});

/** A built page that names each file as a module script, and the first also as a preload. */
const page = (...files: string[]) =>
  [
    `<link rel="modulepreload" fetchPriority="low" href="/${files[0] ?? ''}"/>`,
    ...files.map((file) => `<script type="module" src="/${file}" async=""></script>`),
  ].join('');

type Modules = { entry: string[]; vendor: string[]; notes: string[] };

/** A built client folder: a home page, a notes page that loads one more chunk, and a chunk that loads later. */
const dist = (modules: Modules, later = ['node_modules/effect/dist/Effect.js']) => ({
  '.vite/manifest.json': manifest,
  '.vite/chunk-modules.json': JSON.stringify({
    'assets/entry.js': modules.entry,
    'assets/vendor.js': modules.vendor,
    'assets/notes.js': modules.notes,
    'assets/transport.js': later,
  }),
  'index.html': page('assets/entry.js'),
  'notes.html': page('assets/entry.js', 'assets/notes.js'),
});

const few: Modules = {
  entry: ['apps/web/lib/start.ts', 'node_modules/effect/dist/ui/Component.js'],
  // The bundler can put one module in two chunks. It counts once.
  vendor: ['node_modules/effect/dist/ui/Component.js', 'node_modules/effect/dist/Stream.js'],
  notes: ['features/notes/web/notes-screen.ts'],
};

test('the first screen of a page is its scripts and their static imports, not a dynamic import', () => {
  expect(CheckBundle.firstScreen(page('assets/entry.js'), JSON.parse(manifest))).toEqual([
    'assets/entry.js',
    'assets/vendor.js',
  ]);
});

test('the count is of the largest page, each module once, and not of a later chunk', async () => {
  expect(await inRepo(dist(few), count)).toEqual({
    problems: [],
    modules: 4,
    page: 'notes.html',
  });
});

test('Effect UI is allowed and obsolete client frameworks fail the first screen', async () => {
  const allowed = await inRepo(
    dist({ ...few, notes: ['node_modules/effect/dist/Schema.js'] }),
    count,
  );
  expect(allowed.problems).toEqual([]);
  const { problems } = await inRepo(
    dist({ ...few, notes: ['node_modules/react/index.js'] }),
    count,
  );
  expect(problems).toHaveLength(1);
  expect(problems[0]).toContain('obsolete');
});

test('a first screen over the module budget fails with its page and its count', async () => {
  const many = Array.from({ length: budget + 1 }, (_, index) => `apps/web/lib/module-${index}.ts`);
  const over = await inRepo(dist({ entry: many, vendor: [], notes: [] }), count);
  expect(over.problems).toEqual([
    `index.html: the first screen loads ${budget + 1} modules before the first paint, over the budget of ${budget}. Move code that the first screen does not need behind a dynamic import. To take the modules on purpose, raise \`bundle.max_modules\` in clutch.yaml in a reviewed change.`,
  ]);
  const within = many.slice(1);
  const under = await inRepo(dist({ entry: within, vendor: [], notes: [] }), count);
  expect(under.problems).toEqual([]);
});

test('a build with no list of chunk modules fails, and names the plugin that writes it', async () => {
  const { '.vite/chunk-modules.json': _dropped, ...withoutList } = dist(few);
  const { problems } = await inRepo(withoutList, count);
  expect(problems).toHaveLength(1);
  expect(problems[0]).toContain(
    'Add the `chunkModules` plugin from `apps/web/lib/chunk-modules.ts`',
  );
});

test('a chunk that the list leaves out fails, since its modules cannot be counted', async () => {
  const files = dist(few);
  const listed = JSON.parse(files['.vite/chunk-modules.json']);
  delete listed['assets/vendor.js'];
  const { problems } = await inRepo(
    { ...files, '.vite/chunk-modules.json': JSON.stringify(listed) },
    count,
  );
  expect(problems).toContain(
    'index.html: loads assets/vendor.js, and .vite/chunk-modules.json does not list that chunk.',
  );
});

test('a page with no script fails, and so does a build with no page', async () => {
  const empty = await inRepo({ ...dist(few), 'about.html': '<p>About</p>' }, count);
  expect(empty.problems).toEqual([
    'about.html: has no first screen to count. The page names no module script with a module. Check the web build of the app.',
  ]);
  const { 'index.html': _home, 'notes.html': _notes, ...noPage } = dist(few);
  const none = await inRepo(noPage, count);
  expect(none.problems).toEqual(['The build has no page, so there is no first screen to count.']);
});

test('the project config controls the module limit', async () => {
  for (const max of [3, 4]) {
    const result = await inRepo(
      { ...dist(few), 'clutch.yaml': `bundle:\n  max_modules: ${max}\n` },
      (root) => CheckBundle.bundleProblems(root, CheckBundle.moduleBudget(root)),
    );
    expect(result.problems.length).toBe(max === 3 ? 1 : 0);
  }
});

test('a missing or invalid module budget needs a project setting', async () => {
  for (const value of [
    '{}',
    'bundle: {max_modules: 0}',
    'bundle: {max_modules: 1.5}',
    'bundle: {max_modules: "4"}',
  ]) {
    await inRepo({ 'clutch.yaml': value }, (root) => {
      expect(() => CheckBundle.moduleBudget(root)).toThrow('positive integer');
    });
  }
});

test('a repository without web apps needs no bundle budget, through the API or CLI', async () => {
  for (const apps of [
    {},
    { 'apps/api/package.json': JSON.stringify({ nx: { tags: ['platform:server'] } }) },
    { 'apps/native/package.json': JSON.stringify({ dependencies: { expo: '*' } }) },
  ]) {
    await inRepo(
      {
        'clutch.yaml':
          'schemaVersion: 1\nproject: api\ntemplate: {repo: acme/template}\ncapabilities: {}\n',
        ...apps,
      },
      (root) => {
        expect(CheckBundle.checkBundle(root)).toEqual([]);
        const run = Bun.spawnSync(
          [process.execPath, path.join(import.meta.dir, 'check-bundle.ts')],
          { cwd: root },
        );
        expect(run.exitCode).toBe(0);
        expect(run.stdout.toString()).toContain('no first screen to check');
      },
    );
  }
});

test('a web app still requires a module budget', async () => {
  await inRepo(
    {
      'clutch.yaml': '{}',
      'apps/web/package.json': JSON.stringify({
        dependencies: { effect: '*' },
        nx: { tags: ['platform:web'] },
      }),
    },
    (root) => {
      expect(() => CheckBundle.checkBundle(root)).toThrow('Set bundle.max_modules');
    },
  );
});
