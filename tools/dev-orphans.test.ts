import { expect, test } from 'bun:test';
import { existsSync, readFileSync, symlinkSync } from 'node:fs';
import path from 'node:path';

import * as Dev from '@tools/dev';
import * as DevRun from '@tools/dev-run';
import { inRepo } from '@tools/testing/in-repo';

test('stop finds a real detached app after its supervisor crashes and finishRun exits', async () => {
  await inRepo(
    {
      'app.ts': `import { createServer } from 'node:http';
const server = createServer((_req, res) => res.end('app'));
server.listen(Number(process.env.PORT), '127.0.0.1', () => console.log(JSON.stringify({ pid: process.pid, port: server.address().port })));`,
      'node_modules/.bin/.gitkeep': '',
    },
    async (root) => {
      const binary = path.join(root, 'node_modules/.bin/portless');
      symlinkSync(path.resolve(import.meta.dirname, '../node_modules/.bin/portless'), binary);
      // Other Portless runs reap orphaned groups in their store. Give this fixture its own store.
      const portlessStateDir = path.join(root, '.data/portless');
      const proxy = Bun.serve({ port: 0, fetch: () => new Response('unused proxy') });
      const supervisor = Bun.spawn(
        [
          binary,
          'run',
          '--name',
          `orphan-${path.basename(root)}`,
          process.execPath,
          path.join(root, 'app.ts'),
        ],
        {
          cwd: root,
          env: {
            ...process.env,
            ...Dev.portlessDefaults,
            PORTLESS_PORT: String(proxy.port),
            PORTLESS_HTTPS: '0',
            PORTLESS_TAILSCALE: '0',
            PORTLESS_STATE_DIR: portlessStateDir,
          },
          stdout: 'pipe',
          stderr: 'pipe',
        },
      );
      const stderrPromise = new Response(supervisor.stderr).text();
      const foreign = Bun.spawn(['sleep', '60']);
      const reader = supervisor.stdout.getReader();
      try {
        let output = '';
        while (!/\{"pid":\d+,"port":\d+\}/u.test(output)) {
          const { value, done } = await reader.read();
          if (done) {
            throw new Error(
              `Portless exited before its app started: stdout=${output} stderr=${await stderrPromise}`,
            );
          }
          output += new TextDecoder().decode(value);
        }
        const app: { pid: number; port: number } = JSON.parse(output.slice(output.indexOf('{')));
        DevRun.writeRunRecord(root, [supervisor], { portlessStateDir });
        const saved = JSON.parse(readFileSync(DevRun.runRecordPath(root), 'utf-8'));
        expect(saved.descendants[String(app.pid)].command).toContain('app.ts');
        supervisor.kill('SIGKILL');
        await supervisor.exited;
        await DevRun.finishRun(root, [supervisor]);
        expect(existsSync(DevRun.runRecordPath(root))).toBe(true);
        const response = await fetch(`http://127.0.0.1:${app.port}`);
        expect(await response.text()).toBe('app');
        expect(await DevRun.stopRun(root, { timeoutMs: 10_000 })).toBe(true);
        // The detached app inherited this pipe; EOF means it closed its process output.
        let closed = false;
        while (!closed) {
          const next = await reader.read();
          closed = next.done;
        }
        await expect(fetch(`http://127.0.0.1:${app.port}`)).rejects.toThrow();
        expect(existsSync(DevRun.runRecordPath(root))).toBe(false);
        expect(process.kill(foreign.pid, 0)).toBe(true);
      } finally {
        await reader.cancel().catch(() => {});
        reader.releaseLock();
        supervisor.kill();
        foreign.kill();
        await Promise.all([supervisor.exited, foreign.exited]);
        await DevRun.stopRun(root, { timeoutMs: 10_000 });
        await proxy.stop(true);
      }
    },
  );
}, 30_000);
