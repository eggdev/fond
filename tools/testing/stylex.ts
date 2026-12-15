import path from 'node:path';

/**
 * Test preload, wired in bunfig.toml. StyleX throws when its styles run
 * uncompiled, so each design-system or web app file that imports `@stylexjs/stylex`
 * compiles with the transform the web build uses. A test reads class names,
 * so the collected CSS is not written. `@stylexjs/unplugin/bun` needs a
 * bundler build, so it cannot load a module at test time.
 */
async function loadTransform() {
  const { default: stylex } = await import('@stylexjs/unplugin');
  const root = path.resolve(import.meta.dirname, '../..');
  const { transform } = stylex.raw(
    {
      unstable_moduleResolution: { type: 'commonJS', rootDir: root },
      aliases: { '@repo/*': [path.join(root, 'packages/*')] },
    },
    { framework: 'bun' },
  );
  return typeof transform === 'function' ? transform : transform?.handler;
}

let transform: ReturnType<typeof loadTransform>;
Bun.plugin({
  name: 'stylex-test',
  setup(build) {
    build.onLoad(
      { filter: /\/(?:packages\/design-system\/ui|apps\/web\/src)\/.*\.ts$/u },
      async (args) => {
        const code = await Bun.file(args.path).text();
        if (!code.includes('@stylexjs/stylex')) {
          return { contents: code, loader: 'ts' };
        }
        const compile = await (transform ??= loadTransform());
        const result = await compile?.call(Object.create(null), code, args.path);
        const compiled = typeof result === 'string' ? result : result?.code;
        return { contents: compiled ?? code, loader: 'ts' };
      },
    );
  },
});
