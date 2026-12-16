import { mkdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import * as Build from '@/build';
import * as Registry from '@/doctor/registry';
import * as Format from '@/format';
import * as Git from '@/git';

const defaultRepo = 'eggdev/clutch';

/** Where the release binary keeps its bare clones of Clutch. */
export function cacheFolder(env: globalThis.Record<string, string | undefined> = process.env) {
  return path.join(env['XDG_CACHE_HOME'] || path.join(os.homedir(), '.cache'), 'clutch');
}

/**
 * A bare clone of `url` at `folder`, with its branches and tags fetched now.
 * The release binary reads Clutch through git from it, as a clone reads itself.
 */
export async function cachedClone(url: string, folder: string) {
  if (await Bun.file(path.join(folder, 'HEAD')).exists()) {
    await Git.gitOrThrow(
      folder,
      'fetch',
      '--quiet',
      '--prune',
      '--tags',
      url,
      '+refs/heads/*:refs/heads/*',
    );
  } else {
    await mkdir(path.dirname(folder), { recursive: true });
    await Git.gitOrThrow(path.dirname(folder), 'clone', '--quiet', '--bare', url, folder);
  }
  return folder;
}

/**
 * The Clutch checkout that init reads: this clone, or, in the release
 * binary, a cached clone of `repo` from GitHub that is fetched on each run.
 */
export async function clutchCheckout(repo = defaultRepo) {
  if (await Format.inClone()) {
    return Format.cliRoot;
  }
  const folder = path.join(cacheFolder(), `${repo.replace('/', '__')}.git`);
  return cachedClone(`https://github.com/${repo}.git`, folder);
}

/** The capability registry: the one built into the binary, or the clone's with its pages checked. */
export function capabilityRegistry() {
  return Build.build
    ? Registry.builtInRegistry(Build.build.registry)
    : Registry.loadRegistry(Format.cliRoot);
}
