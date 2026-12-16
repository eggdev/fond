import { expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as ClassPolicyMjs from '@tools/lint/class-policy.mjs';

const root = path.resolve(import.meta.dir, '../..');

/** Lints one TSX file and lists `rule token` for each class diagnostic. */
async function lint(source: string): Promise<string[]> {
  const directory = await mkdtemp(path.join(tmpdir(), 'class-rule-'));
  try {
    await writeFile(path.join(directory, 'screen.tsx'), source);
    const run = Bun.spawnSync([
      path.resolve(root, 'node_modules/.bin/oxlint'),
      '-c',
      path.resolve(root, 'oxlint.config.ts'),
      '--format',
      'json',
      directory,
    ]);
    const result = JSON.parse(run.stdout.toString());
    return result.diagnostics
      .filter((item: { code: string }) => item.code.startsWith('repo-classes('))
      .map(
        (item: { code: string; message: string }) =>
          `${item.code.replace(/^repo-classes\((.+)\)$/u, '$1')} ${item.message.match(/`([^`]+)`/u)?.[1]}`,
      )
      .toSorted();
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

test('splitClass keeps brackets and parentheses inside one part', () => {
  expect(ClassPolicyMjs.splitClass('data-[state=open]:@md:hover:bg-surface')).toEqual({
    variants: ['data-[state=open]', '@md', 'hover'],
    utility: 'bg-surface',
  });
  expect(ClassPolicyMjs.splitClass('[&>svg]:-translate-x-1!')).toEqual({
    variants: ['[&>svg]'],
    utility: 'translate-x-1',
  });
});

test('classProblem accepts roles, variable shorthands and named transitions', () => {
  for (const token of [
    'bg-surface',
    'text-fg-muted',
    '@md:flex-row',
    'data-[state=open]:bg-selected',
    '[&>svg]:size-4',
    'duration-(--speed-quick)',
    'delay-(--speed-fade-out)',
    'transition',
    'transition-colors',
    'bg-(--accent)',
    'p-4',
  ]) {
    expect(ClassPolicyMjs.classProblem(token)).toBeNull();
  }
});

test('classProblem names the rule that each class breaks', () => {
  expect(ClassPolicyMjs.classProblem('bg-[#fff]')).toBe('no-arbitrary-values');
  expect(ClassPolicyMjs.classProblem('hover:p-[13px]')).toBe('no-arbitrary-values');
  expect(ClassPolicyMjs.classProblem('[mask-type:luminance]')).toBe('no-arbitrary-values');
  expect(ClassPolicyMjs.classProblem('duration-[300ms]')).toBe('no-arbitrary-values');
  expect(ClassPolicyMjs.classProblem('duration-300')).toBe('speed-tokens-only');
  expect(ClassPolicyMjs.classProblem('delay-0')).toBe('speed-tokens-only');
  expect(ClassPolicyMjs.classProblem('duration-(--slow)')).toBe('speed-tokens-only');
  expect(ClassPolicyMjs.classProblem('transition-all')).toBe('no-transition-all');
  expect(ClassPolicyMjs.classProblem('dark:bg-surface')).toBe('no-dark-variant');
  expect(ClassPolicyMjs.classProblem('@md:dark:bg-[#000]')).toBe('no-dark-variant');
});

test('class lint reads attributes, templates, helpers and cva variants', async () => {
  expect(
    await lint(`
      const button = cva('rounded-control transition-all', {
        variants: { tone: { danger: 'bg-[#f00]' } },
      });
      export function Screen({ open }: { open: boolean }) {
        return (
          <div className="duration-300 dark:bg-surface">
            <span className={\`p-4 \${open ? 'w-[12px]' : ''}\`} />
            <span className={cn('p-4', { 'delay-150': open })} />
            <button className={button({ tone: 'danger' })} />
          </div>
        );
      }
    `),
  ).toEqual([
    'no-arbitrary-values bg-[#f00]',
    'no-arbitrary-values w-[12px]',
    'no-dark-variant dark:bg-surface',
    'no-transition-all transition-all',
    'speed-tokens-only delay-150',
    'speed-tokens-only duration-300',
  ]);
});

test('class lint ignores strings that are not classes', async () => {
  expect(
    await lint(`
      const label = 'duration-300 dark:bg-[#fff]';
      export function Screen() {
        return <div className="bg-surface transition-colors duration-(--speed-quick)" title={label} />;
      }
    `),
  ).toEqual([]);
});

test('class lint reads Effect UI builder .class(...) calls', async () => {
  expect(
    await lint(`
      export function view(h: { div: { class: (...args: Array<string>) => unknown } }) {
        return h.div.class('bg-[#fff] duration-300 transition-all dark:bg-surface');
      }
    `),
  ).toEqual([
    'no-arbitrary-values bg-[#fff]',
    'no-dark-variant dark:bg-surface',
    'no-transition-all transition-all',
    'speed-tokens-only duration-300',
  ]);
});

test('class lint reads className and class option properties, as a component takes them', async () => {
  expect(
    await lint(`
      export const view = (h: unknown, Badge: (h: unknown, o: object) => unknown) =>
        Badge(h, { className: 'p-[13px] transition-all', class: 'dark:bg-surface' });
    `),
  ).toEqual([
    'no-arbitrary-values p-[13px]',
    'no-dark-variant dark:bg-surface',
    'no-transition-all transition-all',
  ]);
});

/** Roles as tools/design-tokens.ts writes them, small enough to read in a test. */
const roles = {
  families: {
    color: ['bg', 'fg', 'fg-muted', 'line', 'accent', 'old-line'],
    text: ['caption', 'label', 'body'],
    radius: ['control', 'surface'],
    shadow: ['card', 'raised'],
    'font-weight': ['medium', 'semibold'],
    container: ['md', 'xl'],
    spacing: ['control'],
  },
  values: {
    'color-bg': '#08090a',
    'color-fg': '#f7f8f8',
    'color-fg-muted': '#9b9eab',
    'color-line': '#24262b',
    'color-accent': '#5e6ad2',
    'color-old-line': '#24262b',
    'text-caption': '0.8125rem',
    'text-label': '0.9375rem',
    'text-body': '1rem',
    'radius-control': '0.5rem',
    'radius-surface': '0.75rem',
    'font-weight-medium': '500',
    'font-weight-semibold': '600',
  },
  deprecated: { 'color-old-line': ['line'] },
  private: { 'sidebar-tint': 'Sidebar' },
  variables: ['bg', 'fg', 'line', 'spacing', 'color-bg', 'speed-quick', 'sidebar-tint'],
  native: {
    palette: {},
    metrics: { spacing: 4, controlHeight: 44, radiusControl: 8, textBody: 16 },
  },
};

/** Tailwind's defaults for the values the test uses, as node_modules/tailwindcss/theme.css writes them. */
const tailwindDefaults = [
  '--color-gray-500: oklch(55.1% 0.027 264.364);',
  '--text-sm: 0.875rem;',
  '--radius-lg: 0.5rem;',
  '--font-weight-bold: 700;',
].join('\n');

/**
 * Lints files of a fake repository that holds `roles`, with every rule of
 * this plugin, and lists `file rule message` for each diagnostic.
 */
async function lintRepository(files: Record<string, string>): Promise<string[]> {
  const directory = await mkdtemp(path.join(tmpdir(), 'class-repo-'));
  try {
    for (const [name, source] of Object.entries({
      'package.json': '{ "workspaces": ["apps/*", "features/*", "packages/*"] }',
      'packages/design-system/ui/theme-roles.json': JSON.stringify(roles),
      'node_modules/tailwindcss/theme.css': tailwindDefaults,
      '.oxlintrc.json': JSON.stringify({
        plugins: [],
        jsPlugins: [
          { name: 'repo-classes', specifier: path.join(import.meta.dir, 'class-policy.mjs') },
        ],
        rules: { 'repo-classes/known-tokens': 'error', 'repo-classes/raw-style-values': 'error' },
      }),
      ...files,
    })) {
      await mkdir(path.dirname(path.join(directory, name)), { recursive: true });
      await writeFile(path.join(directory, name), source);
    }
    const run = Bun.spawnSync([
      path.resolve(root, 'node_modules/.bin/oxlint'),
      '-c',
      path.join(directory, '.oxlintrc.json'),
      '--format',
      'json',
      ...['apps', 'features', 'packages/design-system/ui/web']
        .map((folder) => path.join(directory, folder))
        .filter((folder) => existsSync(folder)),
    ]);
    return JSON.parse(run.stdout.toString())
      .diagnostics.map(
        (item: { code: string; filename: string; message: string }) =>
          `${path.relative(directory, path.resolve(item.filename))} ${item.code.slice('repo-classes('.length, -1)} ${item.message}`,
      )
      .toSorted();
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

test('known-tokens names the nearest roles of a class theme.css does not declare', async () => {
  const found = await lintRepository({
    'features/notes/web/screen.ts': `export const view = (h) => h.div.class('bg-gray-500 text-sm rounded-lg font-bold bg-old-line text-(--purple) max-w-2xl rounded shadow bg-surface-2 text-fg text-label rounded-control max-w-md h-control w-1/2 border-l bg-accent/50');`,
  });
  expect(found).toEqual([
    'features/notes/web/screen.ts known-tokens `bg-gray-500` names no color role of theme.css, so it renders nothing. Use one of `bg-accent` or `bg-fg-muted`, by job, because each role holds a measured value for one job. See DESIGN.md.',
    'features/notes/web/screen.ts known-tokens `bg-old-line` names a deprecated role. Use `bg-line`, because a deprecated role goes away in a later restyle. See DESIGN.md.',
    'features/notes/web/screen.ts known-tokens `bg-surface-2` names no color role of theme.css, so it renders nothing. Use one of `bg-accent`, `bg-fg`, `bg-fg-muted`, `bg-line`, `bg-bg` or `bg-old-line`, by job, because each role holds a measured value for one job. See DESIGN.md.',
    'features/notes/web/screen.ts known-tokens `font-bold` names no font-weight or font role of theme.css, so it renders nothing. Use `font-semibold`, because each role holds a measured value for one job. See DESIGN.md.',
    'features/notes/web/screen.ts known-tokens `max-w-2xl` names no container or spacing role of theme.css, so it renders nothing. Use one of `max-w-xl`, `max-w-md` or `max-w-control`, by job, because each role holds a measured value for one job. See DESIGN.md.',
    'features/notes/web/screen.ts known-tokens `rounded-lg` names no radius role of theme.css, so it renders nothing. Use `rounded-control`, because each role holds a measured value for one job. See DESIGN.md.',
    'features/notes/web/screen.ts known-tokens `rounded` names no radius role of theme.css, so it renders nothing. Use one of `rounded-control` or `rounded-surface`, by job, because each role holds a measured value for one job. See DESIGN.md.',
    'features/notes/web/screen.ts known-tokens `shadow` names no shadow or color role of theme.css, so it renders nothing. Use one of `shadow-bg`, `shadow-fg`, `shadow-card`, `shadow-line`, `shadow-accent` or `shadow-raised`, by job, because each role holds a measured value for one job. See DESIGN.md.',
    'features/notes/web/screen.ts known-tokens `text-(--purple)` reads `--purple`, which theme.css does not declare. Use a declared role, because an undeclared variable renders nothing. See DESIGN.md.',
    'features/notes/web/screen.ts known-tokens `text-sm` names no text or color role of theme.css, so it renders nothing. Use one of `text-caption` or `text-label`, by job, because each role holds a measured value for one job. See DESIGN.md.',
  ]);
});

test('raw-style-values flags literal colors and sizes in product style objects, and names the token', async () => {
  const native = `
    import { StyleSheet } from 'react-native';
    export const view = (h, theme, nativeMetrics) => [
      h.view.style({ padding: 16, gap: nativeMetrics.spacing * 2, flex: 1, borderRadius: 8, color: '#9b9eab', opacity: 0.5 }),
      h.view.prop('style', { height: 44, backgroundColor: theme.bg, borderColor: 'red' }),
      h.text.style({ fontSize: 15, margin: 0 }),
      StyleSheet.create({ row: { paddingVertical: '13px', color: 'var(--purple)' } }),
    ];
  `;
  const found = await lintRepository({
    'features/notes/native/screen.ts': native,
    'features/notes/native/screen.test.ts': native,
    'apps/native/src/gallery-rows.ts': native,
  });
  expect(
    found.map((line) => line.replace('features/notes/native/screen.ts raw-style-values ', '')),
  ).toEqual([
    '`#9b9eab` in `color` is a raw color. Use the `fg-muted` role, so the value follows the theme and changes in one place. See docs/principles/design-tokens.md.',
    '`13px` in `paddingVertical` is a raw size. Use a size token: a class, `var(--spacing)` or `nativeMetrics`, so the value follows the theme and changes in one place. See docs/principles/design-tokens.md.',
    '`15` in `fontSize` is a raw size. Use a size token: a class, `var(--spacing)` or `nativeMetrics`, so the value follows the theme and changes in one place. See docs/principles/design-tokens.md.',
    '`16` in `padding` is a raw size. Use `nativeMetrics.spacing * 4`, so the value follows the theme and changes in one place. See docs/principles/design-tokens.md.',
    '`44` in `height` is a raw size. Use `nativeMetrics.controlHeight`, so the value follows the theme and changes in one place. See docs/principles/design-tokens.md.',
    '`8` in `borderRadius` is a raw size. Use `nativeMetrics.radiusControl`, so the value follows the theme and changes in one place. See docs/principles/design-tokens.md.',
    '`red` in `borderColor` is a raw color. Use a color role of theme.css, so the value follows the theme and changes in one place. See docs/principles/design-tokens.md.',
    '`var(--purple)` in `color` is a variable that theme.css does not declare. Use a variable of theme.css, so the value follows the theme and changes in one place. See docs/principles/design-tokens.md.',
  ]);
});

test('the class and style lint refuse a private variable outside its component', async () => {
  const found = await lintRepository({
    'features/notes/web/screen.ts': `export const view = (h) => h.div.class('bg-(--sidebar-tint) bg-(--bg)').style({ color: 'var(--sidebar-tint)', borderColor: 'var(--line)' });`,
    'packages/design-system/ui/web/sidebar.ts': `export const view = (h) => h.div.class('bg-(--sidebar-tint)');`,
  });
  expect(found).toEqual([
    'features/notes/web/screen.ts known-tokens `bg-(--sidebar-tint)` reads `--sidebar-tint`, which is private to Sidebar. Use that component, or a public role, because a private variable changes with its component, not with its job. See docs/design/tokens.md.',
    'features/notes/web/screen.ts raw-style-values `var(--sidebar-tint)` in `color` reads `--sidebar-tint`, which is private to Sidebar. Use that component, or a public role, because a private variable changes with its component, not with its job. See docs/design/tokens.md.',
  ]);
});

test('known-tokens agrees with Tailwind on which classes render with the repository theme', async () => {
  const { compile } = await import('@tailwindcss/node');
  const compiler = await compile(
    "@import 'tailwindcss/theme.css' layer(theme);\n@import 'tailwindcss/utilities.css';\n@import './packages/design-system/ui/theme.css';\n",
    { base: root, onDependency: () => null },
  );
  const repoRoles = JSON.parse(
    await Bun.file(path.join(root, 'packages/design-system/ui/theme-roles.json')).text(),
  );
  const read = { ...repoRoles, variables: new Set(repoRoles.variables), defaults: new Map() };
  const colors = ['bg', 'text', 'border', 'ring', 'outline', 'fill', 'divide', 'from', 'shadow'];
  const sample = [
    ...colors.flatMap((prefix) =>
      ['gray-500', 'black', 'accent', 'fg'].map((role) => `${prefix}-${role}`),
    ),
    'text-sm',
    'text-label',
    'text-center',
    'text-transparent',
    'bg-current',
    'bg-none',
    'rounded',
    'rounded-lg',
    'rounded-t',
    'rounded-control',
    'rounded-t-surface',
    'rounded-full',
    'shadow',
    'shadow-lg',
    'shadow-card',
    'shadow-none',
    'font-bold',
    'font-medium',
    'font-mono',
    'tracking-wide',
    'tracking-tight',
    'leading-tight',
    'leading-6',
    'leading-none',
    'border',
    'border-2',
    'border-l',
    'border-b-line',
    'ring-2',
    'outline-none',
    'divide-y',
    'max-w-2xl',
    'max-w-md',
    'w-md',
    'w-64',
    'w-1/2',
    'w-full',
    'h-lg',
    'h-64',
    'h-control',
    'size-md',
    'size-4',
    'min-h-dvh',
    'basis-md',
    'bg-accent/50',
    'bg-(--accent)',
    'text-(--nope)',
  ];
  const disagree = sample.filter((token) => {
    const css = compiler.build([token]);
    const escaped = token
      .replaceAll(/[/()%.]/gu, (char) => `\\${char}`)
      .replaceAll(/[\\()[\].*+?^$|]/gu, (char) => `\\${char}`);
    const renders =
      new RegExp(`\\.${escaped}(?![\\w-])`, 'u').test(css) && !token.includes('--nope');
    return renders === Boolean(ClassPolicyMjs.tokenProblem(token, read));
  });
  expect(disagree).toEqual([]);
});
