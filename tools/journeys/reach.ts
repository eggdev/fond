import { appendFileSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

import * as Apps from '@tools/apps';
import * as Build from '@tools/native/build';

/**
 * The reach rule: the platforms that a change reaches, so the journeys of
 * each one must pass on it. This is the one place that states it. The
 * `reach` job of CI writes it as outputs, and the merge judge (CL-441) reads
 * it to know which platforms a PR must pass on.
 *
 * - Every change reaches web. The web journeys run on every PR.
 * - A change reaches native when it touches a native app, a native journey
 *   (`*.maestro.yaml` or `*.journey.ts`), the native tooling in
 *   `tools/native/` or a shared runtime package. A shared runtime package is
 *   a `type:package` package under `packages/`, or a feature that a native
 *   app depends on.
 * - A sensitive path alone does not reach native. Its risk tier decides who
 *   approves it, not which platforms its journeys run on. So a change to the
 *   merge gate or to `.clutch/risk.yaml` runs the web journeys only.
 * - A push to the default branch reaches every platform.
 *
 * See docs/principles/proof-gates-code.md#proof-decides-the-rest.
 */

export type Reach = { web: boolean; native: boolean; why: string[] };

function manifest(root: string, folder: string) {
  const file = path.join(root, folder, 'package.json');
  return existsSync(file)
    ? (JSON.parse(readFileSync(file, 'utf-8')) as {
        dependencies?: Record<string, string>;
        nx?: { tags?: string[] };
      })
    : undefined;
}

/** The folders that a change to reaches native: native apps, shared runtime packages, and the features a native app uses. */
export function nativeFolders(root: string): string[] {
  const apps = Apps.nativeApps(root);
  const packagesDir = path.join(root, 'packages');
  const packages = existsSync(packagesDir)
    ? readdirSync(packagesDir)
        .map((name) => `packages/${name}`)
        .filter((folder) => manifest(root, folder)?.nx?.tags?.includes('type:package'))
    : [];
  const features = apps.flatMap((app) =>
    Object.keys(manifest(root, `apps/${app}`)?.dependencies ?? {})
      .filter((name) => name.startsWith('@features/'))
      .map((name) => `features/${name.slice('@features/'.length)}`),
  );
  return [...apps.map((app) => `apps/${app}`), ...packages, ...features, 'tools/native'];
}

/** The platforms that the changed files reach, and why native is reached. */
export function reachOf(root: string, files: ReadonlyArray<string>): Reach {
  const folders = nativeFolders(root);
  const why = files.flatMap((file) => {
    if (file.endsWith('.maestro.yaml') || file.endsWith('.journey.ts')) {
      return [`${file} is a native journey`];
    }
    const folder = folders.find((item) => file.startsWith(`${item}/`));
    return folder ? [`${file} is in ${folder}`] : [];
  });
  return { web: true, native: why.length > 0, why };
}

/**
 * The CI outputs. `native` is reached and a native app exists. `ios` and
 * `android` are native too, and at least one native app declares that
 * platform's app ID in its app.json, so CI starts only the lanes that run.
 */
export type Outputs = { native: boolean; ios: boolean; android: boolean };

export function outputsOf(root: string, reach: Reach): Outputs {
  const native = reach.native && Apps.nativeApps(root).length > 0;
  return {
    native,
    ios: native && Build.declaresAppId(root, 'ios'),
    android: native && Build.declaresAppId(root, 'android'),
  };
}

/** The changed files, from `clutch risk`. */
async function changesOf(root: string, base: string, head: string): Promise<string[]> {
  const proc = Bun.spawn(
    [process.execPath, 'tools/clutch.ts', 'risk', '--base', base, '--head', head, '--json'],
    { cwd: root, stdout: 'pipe', stderr: 'inherit' },
  );
  const [out, code] = await Promise.all([new Response(proc.stdout).text(), proc.exited]);
  if (code !== 0) {
    throw new Error(`clutch risk failed (exit ${code}). Read its output above.`);
  }
  return (JSON.parse(out) as { files: { path: string }[] }).files.map((file) => file.path);
}

/**
 * The lines that say what a change reaches. No CI job runs a native journey
 * yet, so a native reach names the platforms that a later job would run.
 */
export function summaryOf(reach: Reach, outputs: Outputs, hasApp: boolean): string[] {
  const lines = ['Web: reached. Every PR runs the web journeys.'];
  if (!reach.native) {
    return [
      ...lines,
      'Native: not reached. No changed file is native code or shared runtime code.',
    ];
  }
  if (!hasApp) {
    return [...lines, 'Native: reached, but the repository has no native app, so nothing runs.'];
  }
  const platforms = [outputs.ios && 'iOS', outputs.android && 'Android'].filter(Boolean);
  return [
    ...lines,
    `Native: reached, because ${reach.why.slice(0, 5).join('; ')}.`,
    `Native platforms reached: ${platforms.join(' and ') || 'none, because the native app declares no app ID'}. No CI job runs a native journey yet: CL-596 adds one. Run the native journeys from a session on a device of the pool.`,
  ];
}

/**
 * `bun tools/journeys/reach.ts --base <ref> --head <ref>`, or `--main` for a
 * push to the default branch. It prints the reach, and writes `native=true`
 * to `GITHUB_OUTPUT` when the change reaches native and a native app exists.
 */
async function main(args: string[], root = process.cwd()) {
  const { values } = parseArgs({
    args,
    options: {
      base: { type: 'string' },
      head: { type: 'string' },
      main: { type: 'boolean' },
    },
  });
  let reach: Reach;
  if (values.main) {
    reach = {
      web: true,
      native: true,
      why: ['a push to the default branch reaches every platform'],
    };
  } else if (values.base && values.head) {
    reach = reachOf(root, await changesOf(root, values.base, values.head));
  } else {
    console.error('Usage: bun tools/journeys/reach.ts --base <ref> --head <ref> | --main');
    return 2;
  }
  const outputs = outputsOf(root, reach);
  console.log(summaryOf(reach, outputs, Apps.nativeApps(root).length > 0).join('\n'));
  if (process.env['GITHUB_OUTPUT']) {
    appendFileSync(
      process.env['GITHUB_OUTPUT'],
      `native=${outputs.native}\nios=${outputs.ios}\nandroid=${outputs.android}\n`,
    );
  }
  return 0;
}

if (import.meta.main) {
  process.exitCode = await main(process.argv.slice(2));
}
