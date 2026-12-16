import { expect, test } from 'bun:test';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { isExempt } from '@tools/lint/ui-mistakes-policy.mjs';

const root = path.resolve(import.meta.dir, '../..');
const rules = [
  'no-loading-text',
  'placeholder-label',
  'icon-button-name',
  'control-label',
  'vague-action-label',
];

/**
 * Lints files in a scratch repository with only this plugin, so the test
 * holds in a project whose `oxlint.config.ts` has not turned the rules on yet.
 * Lists `rule file:line` for each finding.
 */
async function lint(
  files: Record<string, string>,
  env: Record<string, string> = {},
): Promise<string[]> {
  const directory = await mkdtemp(path.join(tmpdir(), 'ui-rule-'));
  try {
    for (const [name, source] of Object.entries({
      'package.json': '{ "workspaces": ["apps/*", "features/*", "packages/*"] }',
      ...files,
    })) {
      await mkdir(path.dirname(path.join(directory, name)), { recursive: true });
      await writeFile(path.join(directory, name), source);
    }
    await writeFile(
      path.join(directory, 'oxlint.json'),
      JSON.stringify({
        plugins: [],
        jsPlugins: [
          { name: 'repo-ui', specifier: path.resolve(root, 'tools/lint/ui-mistakes-policy.mjs') },
        ],
        rules: Object.fromEntries(rules.map((rule) => [`repo-ui/${rule}`, 'error'])),
      }),
    );
    const run = Bun.spawnSync(
      [
        path.resolve(root, 'node_modules/.bin/oxlint'),
        '-c',
        'oxlint.json',
        '--format',
        'json',
        '.',
      ],
      { cwd: directory, env: { ...process.env, REPO_LINT_ALL: undefined, ...env } },
    );
    const result = JSON.parse(run.stdout.toString());
    return result.diagnostics
      .filter((item: { code: string }) => item.code.startsWith('repo-ui('))
      .map(
        (item: { code: string; filename: string; labels: { span: { line: number } }[] }) =>
          `${item.code.slice(8, -1)} ${item.filename}:${item.labels[0]?.span.line}`,
      )
      .toSorted();
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

const screen = 'features/notes/web/notes-screen.ts';

test('a loading state in plain text fails, in children, a ternary and JSX', async () => {
  const source = [
    "export const a = (h) => h.p.attr('role', 'status').children('Loading…');",
    "export const b = (h, failed) => h.p.children(failed ? 'Could not load.' : 'Loading notes…');",
    'export const c = (h) => h.p.children(`Fetching spaces...`);',
    "export const d = (h) => h.div.children(h.span.children('Saving…'));",
    'export const e = () => <p>Loading</p>;',
  ].join('\n');
  expect(await lint({ 'features/notes/web/notes-screen.tsx': source })).toEqual(
    Array.from(
      { length: 5 },
      (_, index) => `no-loading-text features/notes/web/notes-screen.tsx:${index + 1}`,
    ),
  );
});

test('loading words that are no loading state pass, and so does text for a screen reader only', async () => {
  const source = [
    "export const a = (h) => h.span.class('sr-only').children('Loading notes…');",
    "export const b = (h) => Empty(h, { title: 'Loading' });",
    "export const c = (h) => h.p.children('Load more');",
    "export const d = (h) => h.p.children('Something is pending');",
    "export const g = (h) => h.p.children('Nothing here yet…');",
    "export const i = (h) => h.p.children('Something went wrong…');",
    "export const j = (h) => h.p.children('Loading failed. Try again.');",
    'export const k = (h) => h.p.children("Couldn\'t load notes. Loading again…");',
    "export const e = (h, loading) => h.p.children(loading ? Skeleton(h) : 'Done');",
    "export const f = (h) => h.p.attr('aria-label', 'Loading…');",
  ].join('\n');
  expect(await lint({ [screen]: source })).toEqual([]);
});

test('a placeholder with no visible label fails, on an element chain and in options', async () => {
  const source = [
    "export const a = (h) => Input(h).attr('placeholder', 'Email');",
    "export const b = (h) => Input(h).attr('aria-label', 'Email').attr('placeholder', 'Email');",
    "export const c = (h) => Select(h, { items: [], placeholder: 'Pick a fruit' });",
    "export const d = (h) => PasswordInput(h, { attrs: { placeholder: 'Password', 'aria-label': 'Password' } });",
    "export const e = (h) => Input(h, { size: 'sm' }).prop('placeholder', 'Your name');",
    "export const f = (h) => Input(h, { attrs: { 'aria-label': 'Email' } }).attr('placeholder', 'Email');",
  ].join('\n');
  expect(await lint({ [screen]: source })).toEqual(
    Array.from({ length: 6 }, (_, index) => `placeholder-label ${screen}:${index + 1}`),
  );
});

test('a placeholder beside a visible label passes', async () => {
  const source = [
    "export const a = (h) => Field(h, { label: 'Email', children: Input(h).attr('placeholder', 'you@example.com') });",
    "export const b = (h) => TextField(h, { label: 'Title', placeholder: 'Untitled' });",
    "export const c = (h, part) => part.control(Input(h).attr('placeholder', 'Ada'));",
    "export const d = (h) => h.label.children('Name', Input(h).attr('placeholder', 'Ada'));",
    "export const e = (h) => Input(h).id('name').attr('placeholder', 'Ada');",
    "export const f = (h) => SearchInput(h, { attrs: { placeholder: 'Search notes' } });",
    "export const g = (h) => BlurUpImage(h, { src: 'a.png', placeholder: 'data:,' });",
    "export const i = (h) => Input(h).attr('aria-labelledby', 'name-label').attr('placeholder', 'Ada');",
    "export const l = (h) => ui.Input(h, { id: 'name' }).attr('placeholder', 'Ada');",
    // A plain function or method call with a placeholder key is no field.
    "export const j = (t, name) => t('search.hint', { placeholder: name });",
    "export const k = (i18n, name) => i18n.format('hint', { placeholder: name });",
  ].join('\n');
  expect(await lint({ [screen]: source })).toEqual([]);
});

test('an IconButton with no name of its own fails, even inside a tooltip trigger', async () => {
  const source = [
    'export const a = (h) => IconButton(h, { variant: "ghost" }).children(Icon(h, { icon: X }));',
    'export const b = (h, t) => t.trigger(IconButton(h, { variant: "ghost" }));',
    "export const c = (h) => IconButton(h, { variant: 'ghost', ariaLabel: 'Close' });",
    "export const d = (h) => IconButton(h, {}).attr('aria-label', 'Close');",
    "export const e = (h) => IconButton(h, {}).prop('accessibilityLabel', 'Close');",
    "export const f = (h) => IconButton(h, {}).children('Close');",
  ].join('\n');
  expect(await lint({ [screen]: source })).toEqual([
    `icon-button-name ${screen}:1`,
    `icon-button-name ${screen}:2`,
  ]);
});

test('a Switch named only by aria-label in a row with a title fails', async () => {
  const source = [
    "export const a = (h) => h.div.children(h.p.children('Email alerts'), Switch(h, { attrs: { 'aria-label': 'Email alerts' } }));",
    "export const b = (h) => h.div.children(ItemTitle(h).children('Sync'), Checkbox(h, {}).attr('aria-label', 'Sync'));",
  ].join('\n');
  expect(await lint({ [screen]: source })).toEqual([
    `control-label ${screen}:1`,
    `control-label ${screen}:2`,
  ]);
});

test('a Switch with a label, an association, or no title beside it passes', async () => {
  const source = [
    "export const a = (h) => h.div.children(h.p.children('Email alerts'), Switch(h, { label: 'Email alerts' }));",
    "export const b = (h) => h.div.children(h.p.id('t').children('Sync'), Switch(h, { attrs: { 'aria-labelledby': 't' } }));",
    "export const c = (h) => h.div.children(Switch(h, { attrs: { 'aria-label': 'Dark mode' } }));",
    "export const d = (h) => h.div.children(Checkbox(h, { id: 'off', attrs: { 'aria-label': 'Off' } }), Label(h, { htmlFor: 'off' }).children('Off'));",
  ].join('\n');
  expect(await lint({ [screen]: source })).toEqual([]);
});

test('a button labelled OK, Submit or Yes fails, and a verb that names the result passes', async () => {
  const source = [
    "export const a = (h) => button(h, { variant: 'primary', label: 'OK' });",
    "export const b = (h) => Button(h, { variant: 'primary', label: 'Submit' });",
    "export const c = (h) => alertDialogButton(h, { variant: 'primary', label: 'Yes.' });",
    "export const d = (h) => button(h, { variant: 'primary', label: 'Save note' });",
    "export const e = (h) => button(h, { variant: 'primary', label: 'Submit report' });",
    "export const f = (h) => badge(h, { label: 'OK' });",
  ].join('\n');
  expect(await lint({ [screen]: source })).toEqual([
    `vague-action-label ${screen}:1`,
    `vague-action-label ${screen}:2`,
    `vague-action-label ${screen}:3`,
  ]);
});

test('lowerCamelCase view helpers and namespace calls obey placeholder, icon-button and control-label rules', async () => {
  const source = [
    "export const a = (h) => select(h, { items: [], placeholder: 'Pick one' });",
    "export const b = (h) => field(h, { label: 'Email', children: input(h).attr('placeholder', 'a@b.c') });",
    "export const c = (h) => ui.input(h, { id: 'name' }).attr('placeholder', 'Ada');",
    "export const d = (h) => iconButton(h, { variant: 'ghost' });",
    "export const e = (h) => h.div.children(h.p.children('Alerts'), switchControl(h, { attrs: { 'aria-label': 'Alerts' } }));",
  ].join('\n');
  expect(await lint({ [screen]: source })).toEqual([
    `control-label ${screen}:5`,
    `icon-button-name ${screen}:4`,
    `placeholder-label ${screen}:1`,
  ]);
});

test('the design system, gallery demos and tests are exempt, and the baseline holds old findings by text', async () => {
  const bad = "export const a = (h) => h.p.children('Loading…');";
  expect(isExempt('packages/design-system/ui/web/skeleton.ts')).toBe(true);
  expect(isExempt('apps/web/src/gallery-select.ts')).toBe(true);
  // Only the app's gallery demos: a product screen named gallery still counts.
  expect(isExempt('features/photos/web/gallery-screen.ts')).toBe(false);
  expect(isExempt('features/notes/web/notes-screen.test.ts')).toBe(true);
  expect(isExempt(screen)).toBe(false);
  const baseline = JSON.stringify({
    schemaVersion: 1,
    findings: { [screen]: { 'repo-ui/no-loading-text': { "'Loading…'": 1 } } },
  });
  const files = {
    [screen]: `${bad}\nexport const b = (h) => h.p.children('Loading spaces…');`,
    'packages/design-system/ui/web/skeleton.ts': bad,
    'apps/web/src/gallery-select.ts': bad,
    '.clutch/design-baseline.json': baseline,
  };
  // The old finding waits; a new one in the same file still fails.
  expect(await lint(files)).toEqual([`no-loading-text ${screen}:2`]);
  // One more copy of the old text is a new finding.
  expect(await lint({ ...files, [screen]: `${bad}\n${bad.replace(' a ', ' c ')}` })).toEqual([
    `no-loading-text ${screen}:2`,
  ]);
  expect(await lint(files, { REPO_LINT_ALL: '1' })).toEqual([
    `no-loading-text ${screen}:1`,
    `no-loading-text ${screen}:2`,
  ]);
});
