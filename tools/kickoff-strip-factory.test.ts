import { expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import * as KickoffStrip from '@tools/kickoff-strip';
import { inRepo } from '@tools/testing/in-repo';

test('the real clutch.files.yaml keeps factory/ workflows and resets spark.yaml via strip.write', async () => {
  const realFiles = await readFile(path.join(import.meta.dir, '../clutch.files.yaml'), 'utf-8');
  const realClutch = await readFile(path.join(import.meta.dir, '../clutch.yaml'), 'utf-8');
  await inRepo(
    {
      'KICKOFF.md': '# Kickoff\n',
      'clutch.files.yaml': realFiles,
      'clutch.yaml': realClutch,
      'LemmaScript-files.txt':
        'apps/cli/src/workflow/kernel.machine.ts\nfactory/workflows/implement.machine.ts\n',
      'factory/benchmarks/implement-models/benchmark.md': '# Bench\n',
      'factory/workflows/implement.machine.ts': 'export {};\n',
      'factory/runners/spark.yaml': 'machine: spark\nt3_environment: old-id\nssh: agent-dgx\n',
    },
    async (root) => {
      const result = await KickoffStrip.strip(root, 'shop');
      expect(result.removed).toContain('factory/benchmarks/');
      expect(result.written.toSorted()).toEqual([
        'factory/runners/spark.yaml',
        'tools/flaky-tests.json',
      ]);
      const registry = await readFile(path.join(root, 'tools/flaky-tests.json'), 'utf-8');
      expect(JSON.parse(registry)).toMatchObject({ tests: [], removed: [] });
      expect(existsSync(path.join(root, 'factory/benchmarks'))).toBe(false);
      expect(existsSync(path.join(root, 'factory/workflows/implement.machine.ts'))).toBe(true);
      expect(await readFile(path.join(root, 'factory/runners/spark.yaml'), 'utf-8')).toContain(
        't3_environment: local',
      );
      expect(await readFile(path.join(root, 'LemmaScript-files.txt'), 'utf-8')).toContain(
        'factory/workflows/implement.machine.ts',
      );
      expect(await readFile(path.join(root, 'clutch.yaml'), 'utf-8')).toContain(
        'factory_as_code: adopted',
      );
    },
  );
});
