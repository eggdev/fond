import path from 'node:path';

import { NativeVitest } from '@effect/ui-native/node';
import { defineConfig } from 'vitest/config';

const root = path.resolve(import.meta.dirname, '../..');
export default defineConfig({
  root: import.meta.dirname,
  resolve: {
    alias: { '@repo': path.join(root, 'packages'), '@features': path.join(root, 'features') },
  },
  plugins: [NativeVitest.plugin()],
  test: { include: ['ui/native.test.ts', 'ui/native-styles.test.ts', 'ui/combobox.test.ts'] },
});
