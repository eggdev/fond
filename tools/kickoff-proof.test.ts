import { expect, test } from 'bun:test';
import { existsSync } from 'node:fs';

import { proof } from '@tools/kickoff-proof';
import type { Step } from '@tools/kickoff-proof';

/** Runs the proof with `steps`, and gives its lines, the steps it ran and its scratch directory. */
async function run(steps: [string, boolean][]) {
  const lines: string[] = [];
  const ran: string[] = [];
  let scratch = '';
  const code = await proof({
    keep: false,
    log: (line) => lines.push(line),
    steps: (dir): Step[] => {
      scratch = dir;
      return steps.map(([name, passes]) => ({
        name,
        run: () => {
          ran.push(name);
          return passes ? Promise.resolve() : Promise.reject(new Error(`${name} broke`));
        },
      }));
    },
  });
  return { code, lines, ran, scratch };
}

test('a failed step stops the proof, names the step, exits 1 and deletes the scratch directory', async () => {
  const result = await run([
    ['strip', true],
    ['validate', false],
    ['journey --all', true],
  ]);
  expect(result.code).toBe(1);
  expect(result.ran).toEqual(['strip', 'validate']);
  expect(result.lines).toContain('FAIL validate');
  expect(result.lines).toContain('validate broke');
  expect(result.lines.at(-1)).toStartWith('Kickoff proof failed at "validate"');
  expect(existsSync(result.scratch)).toBe(false);
});

test('a proof whose steps all pass exits 0 and deletes the scratch directory', async () => {
  const result = await run([
    ['strip', true],
    ['validate', true],
  ]);
  expect(result.code).toBe(0);
  expect(result.lines.at(-1)).toStartWith('Kickoff proof passed');
  expect(existsSync(result.scratch)).toBe(false);
});
