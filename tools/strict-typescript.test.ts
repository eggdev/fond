import { expect, test } from 'bun:test';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dir, '..');

/** Compile through the actual shared baseline, including its upstream preset. */
async function check(source: string) {
  const folder = await mkdtemp(path.join(tmpdir(), 'clutch-strict-'));
  try {
    await writeFile(path.join(folder, 'program.ts'), source);
    await writeFile(
      path.join(folder, 'tsconfig.json'),
      JSON.stringify({
        extends: path.join(root, 'tsconfig.base.json'),
        compilerOptions: {
          composite: false,
          noEmit: true,
          emitDeclarationOnly: false,
          declarationMap: false,
          types: [],
        },
        files: ['program.ts'],
      }),
    );
    const run = Bun.spawnSync(
      [
        path.join(root, 'node_modules/.bin/tsrs'),
        '--project',
        path.join(folder, 'tsconfig.json'),
        '--pretty',
        'false',
      ],
      { cwd: root, stderr: 'pipe' },
    );
    return { code: run.exitCode, output: `${run.stdout}${run.stderr}` };
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

test('the shared baseline rejects unchecked data and ambiguous optional properties', async () => {
  const result = await check(`
    const values: Array<number> = [];
    export const unchecked: number = values[0];
    const fields: Record<string, number> = {};
    export const unknownField = fields.missing;
    export const explicitUndefined: { value?: string } = { value: undefined };
    export function unused(value: string) { return 1; }
    export function unreachable() { return 1; return 2; }
  `);
  expect(result.code).toBe(2);
  for (const diagnostic of ['TS2322', 'TS4111', 'TS2375', 'TS6133', 'TS7027']) {
    expect(result.output).toContain(diagnostic);
  }
});

test('explicit narrowing and omitted optional fields compile without escape hatches', async () => {
  expect(
    await check(`
    const values: Array<number> = [];
    const first = values[0];
    export const checked = first === undefined ? 0 : first;
    const fields: Record<string, number> = {};
    export const knownField = fields['missing'];
    export const omitted: { value?: string } = {};
    export function used(value: string) { return value; }
  `),
  ).toEqual({ code: 0, output: '' });
});
