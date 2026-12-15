import { expect, test } from 'bun:test';

import * as PathsMjs from '@tools/hooks/paths.mjs';
import * as PrePush from '@tools/hooks/pre-push';

test('docs-only covers Markdown, the docs folder and license texts, and nothing else', () => {
  expect(
    [
      'docs/a.json',
      'AGENTS.md',
      '.agents/skills/kickoff/SKILL.md',
      'LICENSE',
      'packages/x/NOTICE.txt',
    ].every(PathsMjs.isDocsOnly),
  ).toBe(true);
  expect(
    ['tools/check.ts', 'package.json', '.github/workflows/ci.yml'].some(PathsMjs.isDocsOnly),
  ).toBe(false);
});

test('pre-commit scans for secrets, lints, formats, then typechecks the staged tree when code changed', () => {
  expect(
    PathsMjs.stagedCommands(
      ['/repo/tools/a b.ts', '/repo/apps/web/app.css', '/repo/README.md'],
      '/repo',
    ),
  ).toEqual([
    'gitleaks git --staged --redact --no-banner',
    'oxlint --fix "/repo/tools/a b.ts"',
    'stylelint --fix "/repo/apps/web/app.css"',
    'oxfmt --no-error-on-unmatched-pattern "/repo/tools/a b.ts" "/repo/apps/web/app.css" "/repo/README.md"',
    'bun install --frozen-lockfile',
    'nx run-many -t typecheck',
  ]);
  expect(PathsMjs.stagedCommands(['/repo/docs/x.md'], '/repo')).toEqual([
    'gitleaks git --staged --redact --no-banner',
    'oxfmt --no-error-on-unmatched-pattern "/repo/docs/x.md"',
  ]);
});

test('pre-push reads one ref per line and ignores blank lines', () => {
  expect(
    PrePush.parsePushedRefs(
      'refs/heads/a 1111 refs/heads/a 0000\n\nrefs/heads/b 0000 refs/heads/b 2222\n',
    ),
  ).toEqual([
    { localSha: '1111', remoteSha: '0000' },
    { localSha: '0000', remoteSha: '2222' },
  ]);
});

test('pre-push runs validate --changed against the pushed base, never the journeys, and nothing for no change', () => {
  const branch = { localSha: 'a'.repeat(40), remoteSha: 'b'.repeat(40) };
  const deleted = { localSha: '0'.repeat(40), remoteSha: 'c'.repeat(40) };
  const changed = [process.execPath, 'tools/validate.ts', '--changed'];
  expect(PrePush.pushCommand([branch], ['tools/a.ts'])).toEqual([
    ...changed,
    '--base',
    'b'.repeat(40),
  ]);
  expect(PrePush.pushCommand([branch, deleted], null)).toEqual([
    ...changed,
    '--base',
    'b'.repeat(40),
  ]);
  // Two pushed branches compare with the default branch.
  expect(PrePush.pushCommand([branch, { ...branch, localSha: 'd'.repeat(40) }], ['a.md'])).toEqual(
    changed,
  );
  expect(PrePush.pushCommand([deleted], [])).toEqual([]);
  expect(PrePush.pushCommand([branch], ['docs/a.md']).join(' ')).not.toContain('journeys');
});
