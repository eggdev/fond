import path from 'node:path';

import * as Apps from '@tools/apps';
import * as Dev from '@tools/dev';
import * as DevProxy from '@tools/dev-proxy';
import { nativeMain } from '@tools/journeys/native';
import * as Build from '@tools/native/build';
import * as BuildMachine from '@tools/native/build-machine';

/** What the verification calls. A test gives fakes. */
export type ReleaseOptions = {
  readonly build?: typeof Build.nativeBuild;
  readonly run?: typeof nativeMain;
  readonly up?: typeof DevProxy.isUp;
  /** The device port of the build machine. It defaults to the setting. */
  readonly port?: number;
};

/**
 * Verify an embedded iOS bundle against the owned API with Metro unavailable.
 * The health checks use the API of this machine. The build embeds the API at
 * the device port of the build machine, where the device reaches it.
 */
export async function nativeRelease(root: string, options: ReleaseOptions = {}) {
  const { build = Build.nativeBuild, run = nativeMain, up = DevProxy.isUp } = options;
  const apps = Dev.devApps(root);
  const api = apps.find((app) =>
    Apps.isServerApp(Apps.manifestOf(root, path.basename(app.folder))),
  );
  const names = Apps.nativeApps(root);
  if (!api || names.length !== 1) {
    throw new Error('Release verification requires one API and one native app.');
  }
  const origin = Dev.urlOf(root, api.name);
  const metro = apps.find((app) => app.folder === `apps/${names[0]}`);
  if (metro && (await up(Dev.urlOf(root, metro.name), metro.health))) {
    throw new Error(
      'Stop Metro before embedded Release verification; this flow proves launch without it.',
    );
  }
  if (!(await up(origin, api.health))) {
    throw new Error('Start the owned API before Release verification.');
  }
  const embedded = BuildMachine.deviceUrl(origin, options.port ?? BuildMachine.devicePortOf());
  const built = await build({
    root,
    args: [
      '--platform',
      'ios',
      '--configuration',
      'Release',
      '--api-origin',
      embedded,
      '--install',
    ],
  });
  if (built !== 0) {
    return built;
  }
  return run(root, 'ios', { journey: 'notes-sync' });
}

if (import.meta.main) {
  try {
    process.exitCode = await nativeRelease(process.cwd());
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
