import path from 'node:path';

import { NativeVitest } from '@effect/ui-native/node';
import { defineConfig } from 'vitest/config';

const root = path.resolve(import.meta.dirname, '../..');
export default defineConfig({
  root: import.meta.dirname,
  resolve: {
    alias: {
      '@/': `${import.meta.dirname}/`,
      '@repo': path.join(root, 'packages'),
      '@features': path.join(root, 'features'),
    },
  },
  plugins: [NativeVitest.plugin()],
  test: { include: ['src/**/*.test.ts'] },
});
