import { afterAll, expect, test } from 'bun:test';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import * as CheckContract from '@tools/check-contract';

/** The contract check against the template's starter: see `starterAt` in tools/kickoff-strip.ts. */
const root = path.resolve(import.meta.dir, '..');
const scratch: string[] = [];
afterAll(() => Promise.all(scratch.map((dir) => rm(dir, { recursive: true, force: true }))));

/** Writes `files` under `.data/`, so the contract files read the real engine, in a new git repository. */
async function repository(files: Record<string, string>) {
  await mkdir(path.join(root, '.data'), { recursive: true });
  const folder = await mkdtemp(path.join(root, '.data', 'contract-starter-'));
  scratch.push(folder);
  for (const [name, source] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(folder, name)), { recursive: true });
    await writeFile(path.join(folder, name), source);
  }
  return folder;
}

const git = (folder: string, ...args: string[]) =>
  Bun.spawnSync(['git', '-C', folder, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args])
    .stdout.toString()
    .trim();

const billing = (name: string) => `import { command } from '@repo/sync/contract/command';
import { defineContract } from '@repo/sync/contract/define';
export const pay = command('${name}', { input: { id: 'string' }, waits: 'server', access: 'organization', refuses: [], tool: 'none' });
export const billingContract = defineContract('billing', { records: [], commands: [pay], loads: [] });
`;

test("replacing the template's starter breaks nothing on its root commit, and a later base keeps the check", async () => {
  const folder = await repository({
    'KICKOFF.md': '# Kickoff\n',
    'packages/billing/contract/billing.ts': billing('billing/pay'),
    'packages/billing/runtime/contract-claims.test.ts':
      "import { proveClaims } from '@repo/sync/testing/claims';\nproveClaims(billingClient);\n",
  });
  git(folder, 'init', '--quiet');
  expect(
    await CheckContract.writeSnapshot(folder, false, { engineRoot: root, baseCommit: null }),
  ).toEqual([]);
  git(folder, 'add', '--all');
  git(folder, 'commit', '--quiet', '--message', 'The template copy');
  const starter = { engineRoot: root, baseCommit: git(folder, 'rev-parse', 'HEAD') };
  // A new path, since a module loads once for each path. The command billing/pay is gone.
  await rm(path.join(folder, 'packages/billing/contract/billing.ts'));
  await writeFile(path.join(folder, 'packages/billing/contract/charge.ts'), billing('billing/x'));
  await rm(path.join(folder, 'KICKOFF.md'));
  expect(await CheckContract.writeSnapshot(folder, false, starter)).toEqual([]);
  const written = JSON.parse(await readFile(path.join(folder, 'contract.json'), 'utf-8'));
  expect([written.since, written.breaks]).toEqual([null, []]);
  expect(await CheckContract.checkContract(folder, starter)).toEqual([]);
  // A base with a parent that still has KICKOFF.md: a product that added it back, an installed
  // project that lost its manifest, or Clutch and its forks. The removal is a break there.
  git(folder, 'commit', '--quiet', '--allow-empty', '--message', 'A later commit');
  const later = { engineRoot: root, baseCommit: git(folder, 'rev-parse', 'HEAD') };
  const findings = await CheckContract.checkContract(folder, later);
  expect(findings.map((finding) => finding.id)).toEqual([
    'check-contract/one-way-change-not-named',
  ]);
});
