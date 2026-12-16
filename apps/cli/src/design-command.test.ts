import { expect, test } from 'bun:test';
import { readdir, readFile, symlink } from 'node:fs/promises';
import path from 'node:path';

import { designAudit } from '@/design-audit';
import * as GitRepo from '@/testing/git-repo';

const intent = 'docs/contributing/project-intent.md';
const registry = 'docs/contributing/architecture/primitives.yaml';
const main = path.join(import.meta.dir, 'main.ts');
async function cli(cwd: string, ...args: string[]) {
  const proc = Bun.spawn([process.execPath, main, 'design', ...args], {
    cwd,
    stdin: 'ignore',
    stdout: 'pipe',
    stderr: 'pipe',
  });
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  return { stdout, stderr, code };
}

test('a consumer can audit from the public CLI, with no checkout, install or writes', async () => {
  const journey = 'features/records/journeys/keep-access.journey.ts';
  await using repo = await GitRepo.gitRepo(
    {
      'DESIGN.md':
        '# UI\nCenter all screen titles.\nAll screens must have a header.\nOn phones open record details in a full page.',
      'docs/design/ux.md': 'Row actions appear only on hover.',
      'docs/design/interaction-defaults.md': 'Shared patterns',
      [intent]:
        '## Hard invariants\n\n1. **Require permission**\n   before saving.\n\n## Users\n- staff',
      [registry]:
        'invariants:\n  - id: permissions\n    summary: Require permission\n    docs: [docs/contributing/project-intent.md#hard-invariants]\n    journey: keep-access',
      [journey]: '// exercise\nawait page.swipe()\n',
      'features/records/web/row.ts': 'window.scrollTo(0, 0);',
      'apps/native/src/navigation.ts': 'gestureEnabled: false,',
    },
    { git: false },
  );
  const snapshot = async () => {
    const entries = await readdir(repo.root, { recursive: true, withFileTypes: true });
    const files = entries
      .filter((entry) => entry.isFile())
      .map((entry) => path.join(entry.parentPath, entry.name))
      .toSorted();
    return Promise.all(files.map(async (file) => [file, await readFile(file, 'utf-8')]));
  };
  const before = await snapshot();
  const result = await cli(repo.parent, 'audit', '--root', path.basename(repo.root), '--json');
  expect(result.code).toBe(0);
  expect(result.stderr).toBe('');
  const report: Awaited<ReturnType<typeof designAudit>> = JSON.parse(result.stdout);
  expect(report.schemaVersion).toBe(1);
  expect(report.findings.map((f) => f.id).toSorted()).toEqual([
    'assistant-header',
    'gesture-access',
    'header-alignment',
    'mobile-detail',
    'return-state',
    'row-actions',
  ]);
  expect(report.findings).toContainEqual(
    expect.objectContaining({
      file: 'DESIGN.md',
      line: 2,
      source: 'guidance',
      remedy: expect.stringContaining('leading edge'),
    }),
  );
  expect(report.invariants).toContainEqual({
    file: intent,
    line: 3,
    summary: '1. **Require permission** before saving.',
  });
  expect(report.invariants).toContainEqual({
    file: registry,
    line: 2,
    id: 'permissions',
    summary: 'Require permission',
    docs: [`${intent}#hard-invariants`],
    journey: 'keep-access',
    proof: [journey],
  });
  expect(report.evidence).toEqual([{ file: journey, line: 2, topic: 'gesture-access' }]);
  expect(report.gaps).toEqual([]);
  const human = await cli(repo.root, 'audit');
  expect(human.code).toBe(0);
  expect(human.stdout).toContain('DESIGN.md:2');
  expect(human.stdout).toContain('Potential conflicts to verify');
  expect(human.stdout).toContain('No tests ran');
  expect(human.stdout).toContain(journey);
  expect(await snapshot()).toEqual(before);
}, 30_000);

test('missing proof, incomplete input and excluded trees cannot turn into a clean verdict', async () => {
  await using repo = await GitRepo.gitRepo(
    {
      'DESIGN.md': 'Never center the header title.\nAvoid hover-only actions.',
      [registry]:
        'invariants:\n  - id: draft\n    summary: Keep drafts\n    journey: not-written\n  - id: consent\n    summary: Wait for consent\n    journey: consent',
      'docs/design/proposals/past.md': 'Center all page titles.',
      'features/a/journeys/consent.pw.ts': '// old journey',
      'apps/web/node_modules/a/file.ts': 'window.scrollTo(0, 0)',
      'apps/web/large.ts': 'x'.repeat(524_289),
      'apps/web/assistant.tsx': '<PageHeader />',
      'apps/native/tabs.ts': "headerTitleAlign: 'center'",
      'apps/native/details.ts': "navigation.push('RecordDetail')",
      'apps/web/row.tsx': 'className="group-hover:visible"',
      'apps/web/test.spec.ts': 'window.scrollTo(0, 0)',
      'product-benchmarks/case.ts': 'window.scrollTo(0, 0)',
    },
    { git: false },
  );
  await symlink(path.join(repo.root, 'product-benchmarks'), path.join(repo.root, 'src'));
  await symlink(
    path.join(repo.root, 'product-benchmarks/case.ts'),
    path.join(repo.root, 'apps/link.ts'),
  );
  const report = await designAudit(repo.root);
  expect(report.coverage.skipped).toBe(3);
  expect(report.findings.map((f) => f.id).toSorted()).toEqual([
    'assistant-header',
    'header-alignment',
    'mobile-detail',
    'row-actions',
  ]);
  expect(report.invariants[1]?.proof).toEqual(['features/a/journeys/consent.pw.ts']);
  expect(report.gaps.join('\n')).toContain('draft: no journey');
  expect(report.gaps.join('\n')).toContain(intent);
  expect(report.gaps.join('\n')).toContain('Partial scan');
  await repo.write({ [registry]: 'invariants: [' });
  const invalid = await designAudit(repo.root);
  expect(invalid.gaps.join('\n')).toContain('could not be read');
});

test('invalid commands and roots use the JSON error channel', async () => {
  await using repo = await GitRepo.gitRepo({}, { git: false });
  for (const args of [['rewrite'], ['audit', '--root', 'missing']]) {
    const error = await cli(repo.root, ...args, '--json');
    expect(error.code).toBe(1);
    expect(JSON.parse(error.stdout)).toMatchObject({ schemaVersion: 1, status: 'error' });
  }
}, 30_000);

test('distinguishes competing instructions from warnings and flags unsupported UI files', async () => {
  await using repo = await GitRepo.gitRepo(
    {
      'DESIGN.md':
        '# Common UI mistakes\n- Hover-only info\n## Examples\nCenter page titles.\n# Mobile\nNever center the header.',
      'docs/design/layout-and-shell.md':
        'Every detail screen has a top bar. Put Back on the left, truncated title (text-label font-medium) in the middle, and actions on the right. Never drop the back affordance.',
      'app/header.css': '.appBar{justify-content:center}\n.pageTitle{align-items:center}',
      'app/rows.tsx':
        'flex flex-row items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100',
      'app/screens.py': '# custom UI',
      'docs/contributing/review.md': 'Flag a centered screen title as a note.',
      'apps/native/app/(tabs)/account/index.tsx': `function Header() {
<View className="h-16 w-16 items-center justify-center rounded-pill bg-accent/10">
<CardHeader className="text-center">
`,
      'app/template_mobile.html': '<script>list.scrollTop=0</script>',
    },
    { git: false },
  );
  const report = await designAudit(repo.root);
  expect(report.findings.map((f) => [f.file, f.line]).toSorted()).toEqual(
    [
      ['app/header.css', 1],
      ['app/template_mobile.html', 1],
      ['docs/design/layout-and-shell.md', 1],
    ].toSorted(),
  );
  expect(report.gaps.join('\n')).toContain('app/screens.py');
  expect(report.gaps.join('\n')).toContain('docs/design/interaction-defaults.md');
});

test('locates inherited web and native chat chrome and phone alignment in shared component styles', async () => {
  const ui = 'packages/design-system/ui';
  await using repo = await GitRepo.gitRepo(
    {
      [`${ui}/web/agent-chat.ts`]: 'h.div.class(css(styles.header)).children(',
      [`${ui}/native/agent-chat.ts`]: 'h.view.style(s.header.view).children(',
      [`${ui}/styles/drawer.ts`]: `viewport: {
    justifyContent: 'center',
  },
  header: {
    display: 'flex',
    textAlign: { default: 'center', '@media (min-width: 640px)': 'left' },
  },
  handle: {
    opacity: {
      default: 0.7,
    },
    touchAction: 'none',
  },`,
      [`${ui}/styles/overlay.ts`]: `header: { textAlign: { default: 'center' } }`,
    },
    { git: false },
  );
  const report = await designAudit(repo.root);
  expect(report.findings.map((f) => f.id).toSorted()).toEqual([
    'assistant-header',
    'assistant-header',
    'header-alignment',
    'header-alignment',
  ]);
  expect(report.findings.map((f) => f.line).toSorted()).toEqual([1, 1, 1, 6]);
});

test('taste leads separate static conflicts from behavioral evidence', async () => {
  await using repo = await GitRepo.gitRepo(
    {
      'docs/design/forms.md':
        '6 or more options -> Select\nFor six to about fifteen options, use `select`.\nNever choose Select by count.',
      'apps/web/src/chat.tsx': '<Button onClick={() => {}} />\n<Button onClick={send} />',
      'apps/native/src/row.tsx':
        '<Status editable pointerEvents="none" />\n<Status editable={false} pointerEvents="none" />',
      'apps/web/src/screen.tsx':
        'function Main() {\n<AppHeader/>\n<ScreenHeader/>\n}\nfunction Other() {\n<PageHeader/>\n}',
      'features/chat/journeys/act.pw.ts': 'await confirmProposal()',
    },
    { git: false },
  );
  const report = await designAudit(repo.root);
  expect(report.findings.map((item) => [item.id, item.line]).toSorted()).toEqual([
    ['chat-actions', 1],
    ['choice-control', 1],
    ['choice-control', 2],
    ['header-count', 3],
    ['row-actions', 1],
  ]);
  expect(report.evidence.map((item) => item.topic)).toEqual(['chat-actions']);
  expect(report.review.join(' ')).toContain('cancel a swipe');
});
