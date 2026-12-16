import path from 'node:path';

import * as Apps from '@tools/apps';
import type { FingerprintTool } from '@tools/native/build';
import * as NativeDeviceHost from '@tools/native/device-host';
import type { DeviceHost, Platform } from '@tools/native/device-host';

/**
 * The reason that the opened device cannot run the journeys, or none. A run
 * drives the build that is on the device, so the device must have the build of
 * the sources: the fingerprint that `native:build --install` recorded for the
 * device must be the native fingerprint of the app now. A journey that passes
 * on an older build proves nothing about the sources. A JavaScript-only change
 * keeps the fingerprint, and a debug build loads that JavaScript from the dev
 * server.
 */
export async function deviceBuildProblem(
  root: string,
  platform: Platform,
  host: DeviceHost,
  tool: (appRoot: string) => Promise<FingerprintTool>,
): Promise<string | null> {
  const apps = Apps.nativeApps(root);
  if (apps.length !== 1) {
    return `The native journeys need one native app, and the repository has ${apps.length}. Keep one app under apps/ with a native dependency.`;
  }
  const install = `\`AGENT_DEVICE=${host.id()} mise exec -- bun run native:build --platform ${platform} --install\``;
  const installed = NativeDeviceHost.installedOn(root, host);
  if (installed === null) {
    return `This checkout installed no build on the opened device. Install it: ${install}.`;
  }
  if (installed.build?.configuration === 'Release') {
    const head = Bun.spawnSync(['git', 'rev-parse', 'HEAD'], { cwd: root });
    const dirty = Bun.spawnSync(
      ['git', 'status', '--porcelain', '--untracked-files=normal', '--', '.', ':(exclude).clutch'],
      { cwd: root },
    );
    if (
      !head.success ||
      !dirty.success ||
      dirty.stdout.toString().trim() ||
      head.stdout.toString().trim() !== installed.build.revision
    ) {
      return 'The Release build embeds another or uncommitted source revision. Commit source and install the Release build of that revision.';
    }
  }
  const appRoot = path.join(root, 'apps', apps[0] ?? '');
  const fingerprint = await tool(appRoot);
  const { hash } = await fingerprint.create(
    appRoot,
    platform,
    installed.build?.configuration === 'Release'
      ? { NODE_ENV: 'production', EXPO_PUBLIC_API_ORIGIN: installed.build.apiOrigin }
      : undefined,
  );
  return hash === installed.fingerprint
    ? null
    : `The opened device has the build of fingerprint ${installed.fingerprint.slice(0, 8)}, and the sources have ${hash.slice(0, 8)}. Install the build of the sources: ${install}.`;
}
