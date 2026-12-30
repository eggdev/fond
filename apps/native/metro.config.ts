import path from 'node:path';

import { NativeMetro } from '@effect/ui-native/node';
import ExpoMetro from 'expo/metro-config';

const base = ExpoMetro.getDefaultConfig(import.meta.dirname);
const root = path.resolve(import.meta.dirname, '../..');
// Metro combines these expressions and requires identical flags.
const blocked = [base.resolver.blockList].flat();
const results = new RegExp(String.raw`[/\\]test-results[/\\]`, blocked[0]?.flags);
/**
 * React Native iOS requests `lazy=true` in Debug mode, which defers dynamic
 * `import()` calls behind `__loadBundleAsync`. `@effect/ui-native` runs without
 * Expo's runtime loader, so rewrite `lazy=true` to `lazy=false` to serve a
 * complete bundle in Debug just like Release.
 */
const rewrite = base.server.rewriteRequestUrl;
const rewriteRequestUrl = (url: string) => {
  const next = rewrite ? rewrite(url) : url;
  return next.replace(/([?&])lazy=true/u, '$1lazy=false');
};
const config: typeof base = {
  ...base,
  watchFolders: [root],
  server: {
    ...base.server,
    rewriteRequestUrl,
  },
  resolver: {
    ...base.resolver,
    // A journey writes screenshots and flow files between presses. Watching
    // them triggers Fast Refresh over the next control on the simulator.
    blockList: [...blocked, results],
    resolveRequest: (context, name, platform) => {
      let source = name;
      if (name.startsWith('@/')) {
        source = path.join(import.meta.dirname, name.slice(2));
      }
      if (name.startsWith('@repo/')) {
        source = path.join(root, 'packages', name.slice(6));
      }
      if (name.startsWith('@features/')) {
        source = path.join(root, 'features', name.slice(10));
      }
      return base.resolver.resolveRequest
        ? base.resolver.resolveRequest(context, source, platform)
        : context.resolveRequest(context, source, platform);
    },
  },
};
const metro: Promise<ReturnType<typeof ExpoMetro.getDefaultConfig>> =
  NativeMetro.withEffectUi(config);
export default metro;
