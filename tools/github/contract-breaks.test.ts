import { expect, test } from 'bun:test';

import * as AutoMergeFake from '@tools/github/auto-merge-fake';
import * as ContractBreaks from '@tools/github/contract-breaks';
import type { Result } from '@tools/github/stack';

const contract = 'gh api repos/eggdev/clutch/contents/contract.json';

/** The changed files that `contractBreaks` reads, as `changedFiles` gives them. */
const changed = (...names: string[]) => names.map((filename) => ({ filename, patch: '' }));

/** A snapshot of the head that names `breaks`. */
const snapshot = (breaks: unknown): [string, Partial<Result>] => [
  contract,
  { out: JSON.stringify({ breaks }) },
];

const breaksOf = (gh: ReturnType<typeof AutoMergeFake.fake>, ...names: string[]) =>
  ContractBreaks.contractBreaks(gh.run, 'eggdev/clutch', changed(...names), AutoMergeFake.head);

test('contractBreaks gives each name the snapshot of the head names under breaks', async () => {
  const two = AutoMergeFake.fake([snapshot(['A.one', 'B.two'])]);
  expect(await breaksOf(two, 'contract.json')).toEqual(['A.one', 'B.two']);
  expect(two.calls.find((call) => call.startsWith(contract))).toContain(
    `?ref=${AutoMergeFake.head}`,
  );
  expect(await breaksOf(AutoMergeFake.fake([snapshot([])]), 'contract.json')).toEqual([]);
});

test('contractBreaks has no breaks when the head has no contract snapshot', async () => {
  const missing = AutoMergeFake.fake([[contract, { ok: false, err: 'gh: Not Found (HTTP 404)' }]]);
  expect(await breaksOf(missing, 'contract.json')).toEqual([]);
});

test('contractBreaks refuses a snapshot whose breaks is not a list of strings', async () => {
  await expect(
    breaksOf(AutoMergeFake.fake([snapshot('Note.title')]), 'contract.json'),
  ).rejects.toThrow(`contract.json at ${AutoMergeFake.head}: \`breaks\` is not a list of strings.`);
  await expect(breaksOf(AutoMergeFake.fake([snapshot(['A', 1])]), 'contract.json')).rejects.toThrow(
    `contract.json at ${AutoMergeFake.head}`,
  );
});

test('a pull request that does not change contract.json has no breaks, also when the snapshot of its head names one', async () => {
  const gh = AutoMergeFake.fake([snapshot(['Note.title'])]);
  expect(await breaksOf(gh, 'bun.lock')).toEqual([]);
  expect(gh.calls.some((call) => call.startsWith(contract))).toBe(false);
});
