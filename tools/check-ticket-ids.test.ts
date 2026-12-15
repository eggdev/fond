import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as CheckTicketIds from '@tools/check-ticket-ids';
import * as Findings from '@tools/findings';

let root = '';
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'ticket-ids-'));
});
afterEach(() => rm(root, { recursive: true, force: true }));

const write = async (files: Record<string, string>) => {
  for (const [file, text] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(root, file)), { recursive: true });
    await writeFile(path.join(root, file), text);
  }
};

test('a source line that names a ticket is a problem, and a word that only starts like one is not', () => {
  const text = '// CL-920 is the root fix.\nconst ok = "UNCL-1";\nconst fine = "CL-x";\n';
  expect(CheckTicketIds.findTicketIds('a.ts', text, 'CL')).toEqual([
    {
      id: 'check-ticket-ids/ticket-in-source',
      file: 'a.ts',
      line: 1,
      problem: 'names ticket CL-920.',
      fix: 'Say the reason in place. The tracker and the docs may name the ticket.',
    },
  ]);
});

test('the prefix comes from clutch.yaml, so a project checks its own tickets', async () => {
  await write({
    'clutch.yaml': 'project: shop\ntickets:\n  prefix: SHOP\n',
    'packages/cart/total.ts': '// SHOP-1001 holds the rounding.\n// CL-920 is Clutch history.\n',
  });
  expect(await CheckTicketIds.ticketPrefix(root)).toBe('SHOP');
  const findings = await CheckTicketIds.checkTicketIds(root);
  expect(findings.map(Findings.formatFinding)).toEqual([
    'packages/cart/total.ts:1: names ticket SHOP-1001. Say the reason in place. The tracker and the docs may name the ticket.',
  ]);
});

test('it reads apps, packages and features, and skips the CLI, build output, the tracker and the docs', async () => {
  await write({
    'clutch.yaml': 'tickets:\n  prefix: CL\n',
    'apps/native/src/app.ts': '// CL-973\n',
    'features/notes/ui.tsx': '/* CL-1 */\n',
    'apps/cli/src/names.ts': "throw new Error('--issue takes an id such as CL-201');\n",
    'packages/sync/out-tsc/lib/a.d.ts': '// CL-1\n',
    'packages/sync/node_modules/x/index.js': '// CL-1\n',
    'packages/sync/README.md': 'See CL-1.\n',
    '.clutch/issues/CL-1.md': '# CL-1\n',
    'docs/a.md': 'CL-1\n',
    'CHANGELOG.md': 'CL-1\n',
    '.changeset/a.md': 'CL-1\n',
  });
  const findings = await CheckTicketIds.checkTicketIds(root);
  expect(findings.map((finding) => finding.file)).toEqual([
    'apps/native/src/app.ts',
    'features/notes/ui.tsx',
  ]);
});

test('with no clutch.yaml the prefix is CL', async () => {
  expect(await CheckTicketIds.ticketPrefix(root)).toBe('CL');
});
