import { existsSync } from 'node:fs';
import { readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import * as CheckBase from '@tools/check-base';
import * as KickoffStrip from '@tools/kickoff-strip';
import { isMap, isSeq, parseDocument } from 'yaml';

/**
 * Removes the template's notes example, the second step of kickoff, in one
 * command: `packages/notes`, `features/notes`, and every place that wires them
 * in. The tree that it leaves typechecks, and its home route shows a
 * placeholder screen until the first feature takes it over.
 *
 * It refuses unless the base of the branch is the template's starter
 * (`starterAt` in tools/kickoff-strip.ts): the notes removal reaches `main`
 * with the strip and the first feature, in one pull request. Each edit names
 * the text it expects, and throws when the template has drifted from it, so a
 * template change that breaks the removal fails the weekly kickoff proof
 * (tools/kickoff-proof.ts) by name. A second run changes nothing.
 */

/** The folders of the example. */
export const exampleFolders = ['packages/notes', 'features/notes'];

const inExample = /\b(?:packages|features)\/notes(?:\/|$)/u;
const importsExample = /from '@(?:repo|features)\/notes\//u;

/** A changed number of matches means the template drifted. Fail before any write. */
function dropLines(file: string, text: string, line: RegExp, expected = 1) {
  const lines = text.split('\n');
  const kept = lines.filter((candidate) => !line.test(candidate));
  if (lines.length - kept.length !== expected) {
    throw new Error(
      `${file}: expected ${expected} lines matching ${line}. The template changed: update this edit.`,
    );
  }
  return kept.join('\n');
}

/** `text` with `from` replaced by `to` once. Throws when `from` is missing. */
function replaceOnce(file: string, text: string, from: string | RegExp, to: string) {
  const found = typeof from === 'string' ? text.includes(from) : from.test(text);
  if (!found) {
    throw new Error(`${file}: ${String(from)} is missing. The template changed: update this edit.`);
  }
  return text.replace(from, to);
}

const json = (text: string) => JSON.parse(text) as Record<string, unknown>;
const jsonText = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

/** A tsconfig without its references to the example. */
function tsconfigWithout(text: string) {
  const config = json(text) as { references?: { path: string }[] };
  const kept = config.references?.filter((reference) => !inExample.test(reference.path));
  if (!kept || kept.length === config.references?.length) {
    return text;
  }
  config.references = kept;
  return jsonText(config);
}

/** The workspace names of the example. */
const exampleNames = new Set(['@repo/notes', '@features/notes']);

/** A package.json without its dependencies on the example. */
function manifestWithout(text: string) {
  const manifest = json(text) as Record<string, Record<string, string> | undefined>;
  let changed = false;
  for (const field of ['dependencies', 'devDependencies']) {
    const listed = manifest[field];
    if (listed && Object.keys(listed).some((name) => exampleNames.has(name))) {
      manifest[field] = Object.fromEntries(
        Object.entries(listed).filter(([name]) => !exampleNames.has(name)),
      );
      changed = true;
    }
  }
  return changed ? jsonText(manifest) : text;
}

/** A package list that `nx sync` generates, without the example's client or server. */
function packageListWithout(text: string, file: string) {
  const listed = dropLines(file, text, importsExample);
  return replaceOnce(
    file,
    listed,
    /,\s*(?:[A-Za-z_]\w*\.)?notes(?:Client|Server)\b|\b(?:[A-Za-z_]\w*\.)?notes(?:Client|Server),\s*/u,
    '',
  );
}

/** The native home screen until the first feature takes it over. */
const nativeHome = `/** The home screen until the first feature takes it over. */
const KickoffHome = Native.component({
  name: 'Home',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    screen(h).children(h.view.style({ padding: NativeTokens.nativeMetrics.spacing * 8 }).children(heading(h).children('Home'))),
});

`;

/** Each file the removal edits, and its edit. A file that does not exist is skipped. */
const wiring: Record<string, (text: string, file: string) => string> = {
  'packages/application/ui/routes.ts': (text, file) => {
    const routes = dropLines(file, text, /^\s*Notes: Route\.make\('\/notes'/u);
    return routes.includes('Schema.')
      ? routes
      : dropLines(file, routes, /^import \{ Schema \} from 'effect';$/u);
  },
  'oxlint.config.ts': (text, file) => replaceOnce(file, text, /\n\s*'\/notes': \{[^}]*\},/u, ''),
  'apps/web/lib/packages.ts': packageListWithout,
  'apps/native/lib/packages.ts': packageListWithout,
  'apps/api/src/packages.ts': packageListWithout,
  'apps/web/src/app.ts': (text, file) => {
    const routes = dropLines(file, dropLines(file, text, importsExample), /^\s*Notes: \(/u, 2);
    const shell = dropLines(file, routes, /^\s*const ownsWorkspace = /u);
    const home = replaceOnce(file, shell, 'standalone || ownsWorkspace', 'standalone');
    return replaceOnce(
      file,
      home,
      /Home: \(\) => (?:[A-Za-z_]\w*\.)?notesPage\(h, undefined, appName, destinations\),/u,
      'Home: () => Workspace.collection(h, { title: appName, children: [] }), // kickoffHome',
    );
  },
  'apps/native/src/app.ts': (text, file) =>
    replaceOnce(
      file,
      replaceOnce(
        file,
        dropLines(file, dropLines(file, text, importsExample), /^\s*Notes: \(\{ search \}\) =>/u),
        /Home: \(\) => (?:[A-Za-z_]\w*\.)?notesPage\(s\),/u,
        'Home: () => KickoffHome(s, {}), // kickoffHome',
      ),
      'const NavigationMessage = UiSchema.TaggedEnum({',
      `${nativeHome}const NavigationMessage = UiSchema.TaggedEnum({`,
    ),
  'apps/api/src/main.ts': (text, file) =>
    replaceOnce(
      file,
      dropLines(file, text, importsExample),
      /Layer\.provide\((?:[A-Za-z_]\w*\.)?WebhookSignatureLive\), /u,
      '',
    ),
  'apps/api/src/test/socket.ts': (text, file) =>
    dropLines(
      file,
      dropLines(file, text, importsExample),
      /^\s*Layer\.provide\((?:[A-Za-z_]\w*\.)?WebhookSignatureTest\),$/u,
    ),
  'docs/contributing/architecture/primitives.yaml': (text) => {
    const doc = parseDocument(text);
    const primitives = doc.get('primitives', true);
    if (isSeq(primitives)) {
      primitives.items = primitives.items.filter((item) => {
        const code = isMap(item) ? item.get('code', true) : null;
        return !(isSeq(code) && code.items.some((entry) => inExample.test(String(entry))));
      });
    }
    const exceptions = doc.get('exceptions', true);
    if (isSeq(exceptions)) {
      exceptions.items = exceptions.items.filter((item) => {
        const file = isMap(item) ? item.get('file', true) : null;
        return !(file !== null && inExample.test(String(file)));
      });
    }
    return doc.toString({ lineWidth: 0 });
  },
  '.agents/skills/verify/verification.json': (text) => {
    const config = json(text) as { flows: Record<string, { paths?: string[] }> };
    config.flows = Object.fromEntries(
      Object.entries(config.flows)
        .filter(([, flow]) => !flow.paths?.some((entry) => /^features\/notes(?:\/|$)/u.test(entry)))
        .map(([name, flow]) => [
          name,
          flow.paths
            ? { ...flow, paths: flow.paths.filter((entry) => !inExample.test(entry)) }
            : flow,
        ]),
    );
    return jsonText(config);
  },
};

/**
 * The native app's test drove the notes screens. Its replacement keeps the
 * native app suite: the app mounts Home at the root of its stack, with no Back.
 */
const nativeAppTest = `import { TestDevice } from '@effect/ui-native/testing';
import { accessClient } from '@repo/access/runtime/client';
import { AppRoute } from '@repo/application/ui/routes';
import * as Define from '@repo/sync/contract/define';
import * as Pool from '@repo/sync/runtime/pool';
import * as Client from '@repo/sync/ui/client';
import * as UiReportLog from '@repo/sync/ui/report-log';
import { Deferred, Effect, Fiber, Layer } from 'effect';
import { RouterStack } from 'effect/ui';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { App, routed } from '@/src/app';

const mount = (props: Effect.Success<ReturnType<typeof RouterStack.props<typeof AppRoute>>>) =>
  Play.make(App, props);

const back = Locator.make('button Back', (root) =>
  Locator.elements(root).filter(
    (node) =>
      node.props?.['accessibilityRole'] === 'button' &&
      node.props?.['accessibilityLabel'] === 'Back',
  ),
);

test('the app opens Home at the root of its stack, with no Back', async () => {
  const client = Define.clientOf([accessClient]);
  const pool = Pool.createPool(client.commands, {
    records: client.contracts.flatMap((contract) => contract.records),
    commands: client.contracts.flatMap((contract) => contract.commands),
  });
  pool.load({ lastSyncId: 1, tables: {}, groups: [], meta: {}, pending: [] });
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const mounted = yield* Deferred.make<Effect.Success<ReturnType<typeof mount>>>();
        const app = yield* Effect.forkScoped(
          routed(
            RouterStack.props(AppRoute).pipe(
              Effect.flatMap(mount),
              Effect.flatMap((play) => Deferred.succeed(mounted, play)),
            ),
          ),
        );
        const play = yield* Deferred.await(mounted);
        yield* play.expect(Locator.text('Home', { exact: true })).toExist();
        yield* TestHost.settle;
        expect(play.root.all(back)).toHaveLength(0);
        yield* Fiber.interrupt(app);
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(
          TestHost.layer(),
          TestDevice.layer('ios'),
          Client.ClientSync.layer(pool),
          UiReportLog.ReportLog.layer(UiReportLog.createReportLog()),
        ),
      ),
    ),
  );
});
`;

const edits: typeof wiring = {
  ...wiring,
  'docs/design/proposals/notes-list.md': (text) =>
    text
      .replace('status: current', 'status: historical')
      .replace("retired: ''", "retired: 'Kickoff replaced the Notes example.'"),
  'apps/native/src/app.test.ts': (text) => (importsExample.test(text) ? nativeAppTest : text),
};

/** Each tsconfig and package.json that may name the example. */
async function manifests(root: string) {
  const found = ['tsconfig.json'];
  for await (const file of new Bun.Glob('apps/*/{tsconfig*.json,package.json}').scan({
    cwd: root,
  })) {
    found.push(file);
  }
  return found.toSorted();
}

/** Every file of the apps and packages that still imports the example. Tool tests only name it as a fixture. */
async function leftovers(root: string) {
  const left: string[] = [];
  const scan = new Bun.Glob('{apps,packages,features}/**/*.{ts,tsx,json}').scan({
    cwd: root,
  });
  for await (const file of scan) {
    if (file.includes('node_modules/') || file.includes('out-tsc/') || inExample.test(file)) {
      continue;
    }
    const text = await readFile(path.join(root, file), 'utf-8');
    if (/@(?:repo|features)\/notes\b/u.test(text)) {
      left.push(file);
    }
  }
  return left.toSorted();
}

/** One planned edit: the file, its text now, and its text after the removal. */
export type Edit = { file: string; text: string; next: string };

/**
 * Every edit of the removal in `root`, read and made in memory, so a drifted
 * anchor throws before the first write. None when the example is gone.
 */
export async function planEdits(root: string): Promise<Edit[]> {
  if (!exampleFolders.some((folder) => existsSync(path.join(root, folder)))) {
    return [];
  }
  const planned: Edit[] = [];
  for (const [file, edit] of Object.entries(edits)) {
    const full = path.join(root, file);
    if (existsSync(full)) {
      const text = await readFile(full, 'utf-8');
      planned.push({ file, text, next: edit(text, file) });
    }
  }
  for (const file of await manifests(root)) {
    const text = await readFile(path.join(root, file), 'utf-8');
    const next = file.endsWith('package.json') ? manifestWithout(text) : tsconfigWithout(text);
    planned.push({ file, text, next });
  }
  return planned.filter((edit) => edit.next !== edit.text);
}

/** The files that the removal edits, whatever the tree. Tests hold the plan to them. */
export const editedFiles = Object.keys(edits);

/** Removes the notes example from `root`. Returns the paths it changed; none when it is gone already. */
async function removeExample(root: string) {
  const planned = await planEdits(root);
  if (planned.length === 0) {
    return [];
  }
  const changed: string[] = [];
  for (const { file, next } of planned) {
    await writeFile(path.join(root, file), next);
    changed.push(file);
  }
  for (const item of exampleFolders) {
    if (existsSync(path.join(root, item))) {
      await rm(path.join(root, item), { recursive: true, force: true });
      changed.push(item);
    }
  }
  const left = await leftovers(root);
  if (left.length > 0) {
    throw new Error(
      `These files still import the notes example. Add an edit for each: ${left.join(', ')}`,
    );
  }
  return changed;
}

/** Why the removal must not run in `root`, or null when its branch starts from the template's starter. */
export async function refusal(root: string) {
  const base = CheckBase.defaultBranchBase(root);
  return base && (await KickoffStrip.starterAt(root, base))
    ? null
    : 'the base of this branch is not the template starter, so the notes example is not removed here. It goes with the strip and the first feature, in the first pull request of a project made with `gh repo create --template`.';
}

/** Runs a command in `root` and throws with its output when it fails. */
function step(root: string, command: string[]) {
  const run = Bun.spawnSync(command, { cwd: root, stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) {
    throw new Error(
      `${command.join(' ')} failed:\n${run.stderr.toString() || run.stdout.toString()}`,
    );
  }
}

if (import.meta.main) {
  const root = process.cwd();
  const why = await refusal(root);
  if (why) {
    console.error(`kickoff-remove-example: ${why}`);
    process.exit(1);
  }
  const changed = await removeExample(root);
  if (changed.length === 0) {
    console.log('The notes example is gone already. Nothing changed.');
    process.exit(0);
  }
  // The workspace lost two packages: refresh the lockfile, the contract snapshot and the format.
  // Only the lockfile: the feature generator reads the versions of the native test tools that
  // notes installed, so node_modules keeps them until the first feature declares its own.
  step(root, [process.execPath, 'install', '--lockfile-only']);
  step(root, [process.execPath, 'tools/check-contract.ts', '--write']);
  const formatted = changed.filter((file) => existsSync(path.join(root, file)));
  step(root, [process.execPath, 'x', 'oxfmt', '--no-error-on-unmatched-pattern', ...formatted]);
  console.log(`Removed the notes example. Changed ${changed.length} paths:`);
  for (const file of changed) {
    console.log(`  ${file}`);
  }
  console.log('The home route shows a placeholder. Generate the first feature to replace it.');
}
