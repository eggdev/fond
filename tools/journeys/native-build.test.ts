import { expect, test } from 'bun:test';
import { writeFileSync } from 'node:fs';
import path from 'node:path';

import { deviceBuildProblem } from '@tools/journeys/native-build';
import * as NativeDeviceHost from '@tools/native/device-host';
import type { DeviceHost } from '@tools/native/device-host';
import { inRepo } from '@tools/testing/in-repo';

const tool = () =>
  Promise.resolve({ create: () => Promise.resolve({ hash: 'native-same', sources: [] }) });

test('embedded Release proof rejects stale or dirty JavaScript even when native dependencies match', async () => {
  await inRepo(
    {
      '.gitignore': '.data/\ntmp/\n',
      'domain.ts': 'export const revision = 1;\n',
      'apps/mobile/package.json': JSON.stringify({ dependencies: { expo: '1.0.0' } }),
    },
    async (root) => {
      const git = (...args: string[]) => {
        const run = Bun.spawnSync(
          [
            'git',
            '-c',
            'user.name=test',
            '-c',
            'user.email=test@example.com',
            '-c',
            'commit.gpgsign=false',
            '-c',
            'core.hooksPath=/dev/null',
            ...args,
          ],
          { cwd: root },
        );
        if (!run.success) {
          throw new Error(run.stderr.toString());
        }
        return run.stdout.toString().trim();
      };
      git('init', '--quiet');
      git('add', '.');
      git('commit', '--quiet', '-m', 'Fixture');
      const revision = git('rev-parse', 'HEAD');
      const host: DeviceHost = {
        name: 'fixture',
        id: () => 'fixture',
        device: () => {
          throw new Error('No UI required');
        },
      };
      const build = { configuration: 'Release', revision, apiOrigin: 'https://api.example.com' };
      NativeDeviceHost.recordInstalled(root, host, 'native-same', build);
      expect(await deviceBuildProblem(root, 'ios', host, tool)).toBeNull();
      writeFileSync(path.join(root, 'domain.ts'), 'export const revision = 2;\n');
      expect(await deviceBuildProblem(root, 'ios', host, tool)).toContain(
        'uncommitted source revision',
      );
      git('add', '.');
      git('commit', '--quiet', '-m', 'New application');
      expect(await deviceBuildProblem(root, 'ios', host, tool)).toContain('another or uncommitted');
      NativeDeviceHost.recordInstalled(root, host, 'native-same');
      expect(await deviceBuildProblem(root, 'ios', host, tool)).toBeNull();
    },
  );
});
