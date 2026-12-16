import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import * as ThemeRoles from '@tools/theme-roles';

const theme = [
  '@theme inline {',
  '  --*: initial;',
  '  --color-bg: var(--bg);',
  '  --color-line: var(--line);',
  '  /* @deprecated use line or bg */',
  '  --color-old-line: var(--line);',
  '  --shadow-card: var(--elevation-card);',
  '}',
  '@theme static {',
  '  --spacing: 0.25rem;',
  '  --text-body: 1rem;',
  '  --text-body--line-height: 1.5;',
  '  --radius-control: 0.5rem; /* @deprecated use radius-surface */',
  '  --default-font-family: var(--font-sans);',
  '}',
  ':root {',
  '  --bg: #08090a;',
  '  --line: var(--edge);',
  '  --edge: #24262b;',
  '  --speed-quick: 120ms;',
  '  --elevation-card: 0 1px 2px rgb(0 0 0 / 30%);',
  '',
  '  /* @private Sidebar: the wash behind the active item, and its count. */',
  '  --sidebar-tint: #5e6ad21a;',
  '  --sidebar-dim: #f7f8f8b3;',
  '',
  '  --after-blank: #000000;',
  '}',
].join('\n');

/** The declarations of the two blocks, as tools/design-tokens.ts reads them. */
const declarations = [...theme.matchAll(/--([\w-]+):\s*([^;]+);/gu)]
  .slice(0, 9)
  .map(([, name = '', raw = '']) => [name, raw.trim()] as const);

test('themeRoles lists each role by namespace with its resolved value, and the deprecated variables', () => {
  const roles = ThemeRoles.themeRoles(theme, declarations, {
    palette: { bg: '#08090a' },
    metrics: { spacing: 4 },
  });
  expect(roles.families).toEqual({
    color: ['bg', 'line', 'old-line'],
    shadow: ['card'],
    text: ['body'],
    radius: ['control'],
    speed: ['quick'],
  });
  expect(roles.values).toEqual({
    'color-bg': '#08090a',
    'color-line': '#24262b',
    'color-old-line': '#24262b',
    'shadow-card': '0 1px 2px rgb(0 0 0 / 30%)',
    'text-body': '1rem',
    'radius-control': '0.5rem',
  });
  expect(roles.deprecated).toEqual({
    'color-old-line': ['line', 'bg'],
    'radius-control': ['radius-surface'],
  });
  expect(roles.private).toEqual({ 'sidebar-tint': 'Sidebar', 'sidebar-dim': 'Sidebar' });
  expect(roles.variables).toContain('speed-quick');
  expect(roles.native).toEqual({ palette: { bg: '#08090a' }, metrics: { spacing: 4 } });
});

test('commentsOf gives each declaration the comment that heads its run, until a blank line', () => {
  const docs = ThemeRoles.commentsOf(
    [
      '  /* Group. */',
      '  /* One. Use: here. */',
      '  --one: 1;',
      '  --two:',
      '    2;',
      '  /*',
      '   * Three. Use: there.',
      '   */',
      '  --three: 3;',
      '',
      '  --four: 4;',
    ].join('\n'),
  );
  expect(Object.fromEntries(docs)).toEqual({
    one: 'Group. One. Use: here.',
    two: 'Group. One. Use: here.',
    three: 'Three. Use: there.',
    four: '',
  });
});

test('every color and shadow role of theme.css names its job and when to use it', () => {
  const source = readFileSync(
    path.resolve(import.meta.dir, '../packages/design-system/ui/theme.css'),
    'utf-8',
  );
  const missing = [...ThemeRoles.roleDocs(source)]
    .filter(([name, doc]) => /^(?:color|shadow)-/u.test(name) && !/\bUse:/u.test(doc))
    .map(([name]) => name);
  expect(missing).toEqual([]);
});
