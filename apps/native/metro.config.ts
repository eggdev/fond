import path from 'node:path';

import { NativeMetro } from '@effect/ui-native/node';
import ExpoMetro from 'expo/metro-config';

const base = ExpoMetro.getDefaultConfig(import.meta.dirname);
const root = path.resolve(import.meta.dirname, '../..');
const config: typeof base = {
  ...base,
  watchFolders: [root],
  resolver: {
    ...base.resolver,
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
