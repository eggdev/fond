import path from 'node:path';

import { NativeVitest } from '@effect/ui-native/node';
import stylex from '@stylexjs/unplugin/vite';
import { defineConfig } from 'vitest/config';

const root = path.resolve(import.meta.dirname, '../..');
export default defineConfig({
  root: import.meta.dirname,
  resolve: {
    alias: { '@repo': path.join(root, 'packages'), '@features': path.join(root, 'features') },
  },
  // StyleX compiles the design system's web controls, which a test may render.
  plugins: [
    NativeVitest.plugin(),
    stylex({
      unstable_moduleResolution: { type: 'commonJS', rootDir: root },
      aliases: { '@repo/*': [path.join(root, 'packages/*')] },
    }),
  ],
  test: { include: ['native/**/*.test.ts'] },
});
