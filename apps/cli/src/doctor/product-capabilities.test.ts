import { expect, test } from 'bun:test';
import path from 'node:path';

import * as Detect from '@/doctor/detect';
import * as Registry from '@/doctor/registry';
import * as Format from '@/format';
import * as GitRepo from '@/testing/git-repo';

/**
 * The product and UX capabilities, as a project that takes Clutch's tools
 * sees them: missing with none of the files, partial with the files and the
 * gate off, and present once each is set up as Clutch has it.
 */
const ids = [
  'ux_thesis',
  'product_bar',
  'screens_evidence',
  'verification_enforced',
  'copy_check',
  'proposals_gate',
  'design_metadata',
];

const ux = [
  'Reference product',
  'Screens',
  'Honest states',
  'What users never see',
  'Voice and copy',
  'Done for a visible change',
]
  .map((name) => `## ${name}\n\nText.\n`)
  .join('\n');

/** The tool files that the capabilities detect, with any content. */
const tools = {
  'tools/github/screens-gate.ts': 'export {};\n',
  'tools/github/verification-record.ts': 'export {};\n',
  'tools/github/proposals-gate.ts': 'export {};\n',
  'tools/check-copy.ts': 'export {};\n',
  'docs/design/ux.md': '# UX thesis\n',
  'docs/principles/product-bar.md': '# Hold the product bar\n',
  'packages/design-system/ui/button.meta.ts': 'export {};\n',
};

const gates = (mode: string) =>
  `schemaVersion: 1\nproject: shop\ntemplate: { repo: eggdev/clutch }\ncapabilities: {}\nscreens: { gate: ${mode} }\nverification: { gate: ${mode} }\nproposals: { gate: ${mode} }\n`;

const manifest = (checks: string[]) =>
  JSON.stringify({ nx: { targets: { checks: { dependsOn: checks } } } });

/** The detected status of each product capability in a repository with `files`. */
async function statuses(files: globalThis.Record<string, string>) {
  const registry = await Registry.loadRegistry(Format.cliRoot);
  const entries = (registry.capabilities ?? []).filter((entry) => ids.includes(entry.id));
  expect(entries.map((entry) => entry.id).toSorted()).toEqual(ids.toSorted());
  await using repo = await GitRepo.gitRepo(files);
  const found = await Detect.detect(repo.root, entries);
  return Object.fromEntries(found.map((item): [string, string] => [item.id, item.status]));
}

const every = (status: string) => Object.fromEntries(ids.map((id) => [id, status]));

test('a project with none of the product capabilities has each one missing', async () => {
  expect(await statuses({ 'package.json': '{}' })).toEqual(every('missing'));
});

test('a project with the files but the gates off, the sections gone and check-copy observed is partial', async () => {
  expect(
    await statuses({
      ...tools,
      'clutch.yaml': gates('off'),
      'package.json': manifest(['knip']),
      'docs/principles/index.md': '# Principles\n',
    }),
  ).toEqual(every('partial'));
});

test('a project set up as Clutch is has each one present, and observe is not enforced', async () => {
  const files = {
    ...tools,
    'clutch.yaml': gates('enforce'),
    'package.json': manifest(['knip', 'check-copy', 'check-design-system']),
    'docs/design/ux.md': `# UX thesis\n\n${ux}`,
    'docs/principles/index.md': '| [Hold the product bar](./product-bar.md) | x | y |\n',
  };
  expect(await statuses(files)).toEqual(every('present'));
  const observed = await statuses({ ...files, 'clutch.yaml': gates('observe') });
  expect(observed).toEqual({ ...every('present'), verification_enforced: 'partial' });
});

test('doctor --check fails a project that neither adopts nor waives them', async () => {
  await using repo = await GitRepo.gitRepo({ 'package.json': '{}', 'clutch.yaml': gates('off') });
  const proc = Bun.spawn(
    [
      process.execPath,
      path.join(import.meta.dir, '../main.ts'),
      'doctor',
      '--root',
      repo.root,
      '--check',
    ],
    { stdout: 'pipe', stderr: 'pipe' },
  );
  const [stdout, code] = await Promise.all([new Response(proc.stdout).text(), proc.exited]);
  expect(code).toBe(1);
  for (const id of ids) {
    expect(stdout).toContain(`unwaived gap: ${id} is `);
  }
});
