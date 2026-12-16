import { spawn, spawnSync } from 'node:child_process';
import nodePath from 'node:path';

import type { Plugin } from 'vite';

/** Formats `file(line,col): error TS...` as `file:line:col - error TS...` for readable terminal output. */
function formatDiagnostics(raw: string): string {
  return raw.replaceAll(/^([^\s(]+)\((\d+),(\d+)\):/gmu, '$1:$2:$3 -').trim();
}

/**
 * Type-checks the Vite project root with `tsrs --build` during `vite dev` (on
 * startup and `.ts`/`.tsx` edits) and `vite build`, replacing `vite-plugin-checker`
 * so the web toolchain never spawns the JS TypeScript compiler.
 */
export function tsrsChecker(repoRoot: string, tsconfigPath = 'tsconfig.json'): Plugin {
  const bin = nodePath.join(repoRoot, 'node_modules/.bin/tsrs');
  let projectRoot = repoRoot;
  let isBuild = false;

  return {
    name: 'app-build:tsrs-checker',
    configResolved(config) {
      projectRoot = config.root;
      isBuild = config.command === 'build';
    },
    configureServer(server) {
      let running = false;
      let pending = false;
      let active: ReturnType<typeof spawn> | null = null;
      const runCheck = () => {
        if (running) {
          pending = true;
          return;
        }
        running = true;
        pending = false;
        const child = spawn(bin, ['--build', tsconfigPath, '--pretty', 'false'], {
          cwd: projectRoot,
          stdio: ['ignore', 'pipe', 'pipe'],
        });
        active = child;
        let output = '';
        child.stdout.on('data', (chunk: Buffer) => {
          output += chunk.toString();
        });
        child.stderr.on('data', (chunk: Buffer) => {
          output += chunk.toString();
        });
        child.on('close', (code) => {
          running = false;
          active = null;
          if (code === 0) {
            server.config.logger.info('[tsrs] Found 0 errors.');
          } else {
            const formatted = formatDiagnostics(output);
            server.config.logger.error(formatted || `[tsrs] exited with code ${String(code)}`);
          }
          if (pending) {
            runCheck();
          }
        });
      };
      const onFileChange = (file: string) => {
        if (/\.[cm]?tsx?$/u.test(file) || file.endsWith('tsconfig.json')) {
          runCheck();
        }
      };
      server.watcher.on('change', onFileChange);
      server.watcher.on('add', onFileChange);
      server.watcher.on('unlink', onFileChange);
      server.httpServer?.once('close', () => {
        active?.kill('SIGTERM');
      });
      // Edits during the watcher's initial scan can become its baseline without
      // a change event. Check again once it has registered the source files.
      server.watcher.once('ready', runCheck);
      runCheck();
    },
    buildStart() {
      if (!isBuild) {
        return;
      }
      const run = spawnSync(bin, ['--build', tsconfigPath, '--pretty', 'false'], {
        cwd: projectRoot,
        encoding: 'utf-8',
      });
      if (run.status !== 0) {
        const formatted = formatDiagnostics(`${run.stdout ?? ''}${run.stderr ?? ''}`);
        this.error(formatted || `[tsrs] exited with code ${String(run.status)}`);
      }
    },
  };
}
