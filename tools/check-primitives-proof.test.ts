import { expect, test } from 'bun:test';

import { proofProblems } from '@tools/check-primitives-proof';
import { inRepo } from '@tools/testing/in-repo';

const registry = 'docs/contributing/architecture/primitives.yaml';
const file = 'features/pay/journeys/pay.journey.ts';
const journey = 'pay';
const spec = { [file]: '', [registry]: 'invariants: [{id: paid, journey: pay}]' };
const measures = 'test-results/journeys/measures/pay.json';

test('an empty registry or missing execution evidence fails', async () => {
  expect(await inRepo({ [registry]: 'invariants: []' }, proofProblems)).toHaveLength(1);
  expect(await inRepo(spec, proofProblems)).toHaveLength(1);
});

test('all device attempts must match the registered spec', async () => {
  const runs = ['Phone', 'Tablet', 'Desktop'].map((device) => ({
    device,
    platform: 'web',
    result: 'passed',
    attempts: [{ device, status: 'passed', journey, file }],
  }));
  const check = () =>
    inRepo({ ...spec, [measures]: JSON.stringify({ file, journey, runs }) }, proofProblems);
  expect(await check()).toEqual([]);
  runs[0]?.attempts.pop();
  expect(await check()).toEqual(['paid: pay has no passing attempt on Phone.']);
});
