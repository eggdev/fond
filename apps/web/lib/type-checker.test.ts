import { expect, test } from 'bun:test';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../../..');
const config = path.join(root, 'apps/web/vite.config.ts');
const cli = path.join(root, 'node_modules/vite/bin/vite.js');

/** Own one real Vite process and observe diagnostics without polling or fixed waits. */
function vite(folder: string, args: string[]) {
  const child = spawn('node', [cli, ...args, '--config', config], {
    cwd: folder,
    env: { ...process.env, FORCE_COLOR: '0' },
    stdio: ['ignore', 'pipe', 'pipe'],
    signal: AbortSignal.timeout(20_000),
  });
  const exited = Promise.withResolvers<number | null>();
  const readers = new Set<() => void>();
  let output = '';
  let failure: Error | undefined;
  const notify = () => {
    for (const reader of readers) {
      reader();
    }
  };
  const append = (chunk: Buffer) => {
    output += chunk.toString();
    notify();
  };
  child.stdout.on('data', append);
  child.stderr.on('data', append);
  child.on('error', (error) => {
    failure = error;
    exited.resolve(null);
    notify();
  });
  child.on('close', (code) => {
    exited.resolve(code);
    notify();
  });
  return {
    output: () => output,
    exited: exited.promise,
    async waitFor(pattern: RegExp) {
      const ready = Promise.withResolvers<null>();
      const check = () => {
        if (pattern.test(output)) {
          ready.resolve(null);
        } else if (failure || child.exitCode !== null || child.signalCode !== null) {
          ready.reject(
            new Error(`Vite stopped before ${pattern}: ${failure?.message ?? ''}\n${output}`),
          );
        }
      };
      readers.add(check);
      check();
      try {
        await ready.promise;
      } finally {
        readers.delete(check);
      }
    },
    async close() {
      if (child.exitCode === null && child.signalCode === null) {
        child.kill('SIGTERM');
      }
      await exited.promise;
    },
  };
}

test('the real web checker reports and clears dev errors through solution references, and blocks invalid builds', async () => {
  await mkdir(path.join(root, '.data'), { recursive: true });
  const folder = await mkdtemp(path.join(root, '.data', 'vite-checker-'));
  const source = path.join(folder, 'app/main.ts');
  const transcript: string[] = [];
  const invalid = "export const total: number = 'wrong';\n";
  const valid = 'export const total: number = 1;\n';
  try {
    await mkdir(path.join(folder, 'app'));
    await writeFile(
      path.join(folder, 'tsconfig.json'),
      JSON.stringify({
        extends: path.join(root, 'tsconfig.base.json'),
        files: [],
        references: [{ path: './app' }],
      }),
    );
    await writeFile(
      path.join(folder, 'app/tsconfig.json'),
      JSON.stringify({
        extends: '../tsconfig.json',
        compilerOptions: {
          types: [],
          outDir: '../types',
          tsBuildInfoFile: '../types/app.tsbuildinfo',
        },
        include: ['*.ts'],
      }),
    );
    await writeFile(
      path.join(folder, 'index.html'),
      '<div id="app"></div><script type="module" src="/app/main.ts"></script>',
    );
    await writeFile(source, invalid);
    const dev = vite(folder, [folder, '--host', '127.0.0.1', '--port', '0']);
    try {
      await dev.waitFor(/Type 'string' is not assignable to type 'number'/u);
      expect(dev.output()).toContain("Type 'string' is not assignable to type 'number'");
      expect(dev.output()).toContain('app/main.ts:1:14');
      await writeFile(source, valid);
      await dev.waitFor(/Found 0 errors\.|No errors/u);
      expect(dev.output()).toMatch(/Found 0 errors\.|No errors/u);
    } finally {
      transcript.push(`DEV\n${dev.output()}`);
      await dev.close();
    }
    await writeFile(source, invalid);
    const bad = vite(folder, ['build', folder]);
    try {
      expect(await bad.exited).not.toBe(0);
      expect(bad.output()).toContain('TS2322');
    } finally {
      transcript.push(`INVALID BUILD\n${bad.output()}`);
      await bad.close();
    }
    await writeFile(source, valid);
    const good = vite(folder, ['build', folder]);
    try {
      expect(await good.exited).toBe(0);
    } finally {
      transcript.push(`VALID BUILD\n${good.output()}`);
      await good.close();
    }
  } finally {
    try {
      const evidence = path.join(root, 'test-results/web');
      await mkdir(evidence, { recursive: true });
      await writeFile(path.join(evidence, 'type-checker.log'), transcript.join('\n'));
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  }
}, 60_000);
