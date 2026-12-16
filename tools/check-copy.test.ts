import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as CheckCopy from '@tools/check-copy';
import * as Findings from '@tools/findings';

let root = '';
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'check-copy-'));
});
afterEach(() => rm(root, { recursive: true, force: true }));

const write = async (files: Record<string, string>) => {
  for (const [file, text] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(root, file)), { recursive: true });
    await writeFile(path.join(root, file), text);
  }
};

const managed = `paths:
  - features/*/web/**/*.{ts,tsx}
skip:
  - '**/*.test.{ts,tsx}'
  - '**/gallery-*.{ts,tsx}'
rules:
  - phrase: click here
    reason: The words say nothing about where the link goes.
    use_instead: Name the destination.
  - phrase: oops
    reason: It makes light of a failure.
    use_instead: Say what failed.
  - phrase: something went wrong
    whole: true
    reason: It gives no detail.
    use_instead: Say what failed and the next step.
`;

test('strings, templates and JSX text are copy, and comments and imports are not', () => {
  const source = [
    "import { x } from './click-here';",
    '// Click here is a comment.',
    "h.p.children('Saved');",
    ['const t = `$', '{count} notes, click here`;'].join(''),
    'const view = <p>Oops, again</p>;',
  ].join('\n');
  expect(CheckCopy.copyStrings('a.tsx', source)).toEqual([
    { text: 'Saved', line: 3 },
    { text: '{} notes, click here', line: 4 },
    { text: 'Oops, again', line: 5 },
  ]);
});

test('a phrase matches whole words in any case, and a word that only contains it does not', async () => {
  await write({ 'tools/copy-rules.yaml': managed });
  const { rules } = await CheckCopy.loadRules(root);
  const source = "a('CLICK  HERE for more');\nb('Aurora Scoops');\nc('oops');\n";
  expect(CheckCopy.findCopy('a.ts', source, rules).map(Findings.formatFinding)).toEqual([
    'a.ts:1: says "click here". The words say nothing about where the link goes. Use instead: Name the destination.',
    'a.ts:3: says "oops". It makes light of a failure. Use instead: Say what failed.',
  ]);
});

test('a whole rule fails a bare string, and passes one that gives the detail', async () => {
  await write({ 'tools/copy-rules.yaml': managed });
  const { rules } = await CheckCopy.loadRules(root);
  const source = [
    "a('Something went wrong.');",
    "b('Something went wrong: the note did not save.');",
    ['c(`Something went wrong: $', '{reason}`);'].join(''),
  ].join('\n');
  const findings = CheckCopy.findCopy('a.ts', source, rules);
  expect(findings.map((finding) => [finding.id, finding.line])).toEqual([
    ['check-copy/bare-phrase', 1],
  ]);
});

test('managed copy rules include named web and native hosts, excluding tests and services', async () => {
  const source = "h.p.children('Click here');";
  await write({
    'tools/copy-rules.yaml': await Bun.file(path.join(import.meta.dir, 'copy-rules.yaml')).text(),
    'apps/market-web/src/notice.ts': source,
    'apps/market-native/src/app.tsx': source,
    'apps/market-api/src/main.ts': source,
    'apps/market-web/src/result.test.ts': source,
  });
  const findings = await CheckCopy.checkCopy(root);
  expect(findings.map((finding) => finding.file)).toEqual([
    'apps/market-native/src/app.tsx',
    'apps/market-web/src/notice.ts',
  ]);
});

test('the project file adds phrases, internal words and paths to the managed rules', async () => {
  await write({
    'tools/copy-rules.yaml': managed,
    '.clutch/copy-rules.yaml': `paths:
  - apps/web/src/**/*.ts
rules:
  - phrase: object pool
    reason: It is an internal name.
    use_instead: Name what the person sees.
`,
    'features/notes/web/empty.ts': "Empty(h, { title: 'Oops' });\n",
    'features/notes/web/empty.test.ts': "expect('Oops').toBe('Oops');\n",
    'features/notes/web/gallery-demo.ts': "demo('click here');\n",
    'features/notes/model/home.ts': "const intro = 'click here';\n",
    'apps/web/src/app.ts': "h.p.children('Synced from the object pool');\n",
  });
  const findings = await CheckCopy.checkCopy(root);
  expect(findings.map((finding) => `${finding.file}:${finding.line} ${finding.problem}`)).toEqual([
    'apps/web/src/app.ts:1 says "object pool". It is an internal name.',
    'features/notes/web/empty.ts:1 says "oops". It makes light of a failure.',
  ]);
});

test('a rule with a missing field fails with the file and the field', async () => {
  await write({
    'tools/copy-rules.yaml': 'rules:\n  - phrase: click here\n    reason: Vague.\n',
  });
  await expect(CheckCopy.loadRules(root)).rejects.toThrow(
    'tools/copy-rules.yaml: rule 1 needs `use_instead` as text.',
  );
});

test("the managed rules reject each filler word of the UX thesis's voice rules", async () => {
  const repo = path.resolve(import.meta.dir, '..');
  const { rules } = await CheckCopy.loadRules(repo);
  const phrases = rules.map((rule) => rule.phrase);
  for (const filler of [
    'create one to get started',
    'simply',
    'easily',
    'oops',
    'you can change this later',
  ]) {
    expect(phrases).toContain(filler);
  }
  const source = "h.p.children('Simply paste the link');\nh.p.children('Easily share a note');\n";
  expect(CheckCopy.findCopy('a.ts', source, rules).map((finding) => finding.line)).toEqual([1, 2]);
});

const errorRules = `${managed}
error_copy:
  reason: It says what failed but not what to do.
  use_instead: End with the step that fixes it.
  next_actions:
    - try again
    - check
    - enter
`;

test('error keys are the keys that hold error copy, and not titles, tokens or lists', () => {
  for (const key of ['error', 'errorMessage', 'errorText', 'loadError', 'codeError', 'url_error']) {
    expect([key, CheckCopy.isErrorKey(key)]).toEqual([key, true]);
  }
  for (const key of ['errorTitle', 'errorTint', 'errors', 'retry', 'failed', 'loadFailed']) {
    expect([key, CheckCopy.isErrorKey(key)]).toEqual([key, false]);
  }
});

test('an error string that names no next step fails, with its reason and what to use instead', async () => {
  await write({ 'tools/copy-rules.yaml': errorRules });
  const { rules, error_copy: errorCopy } = await CheckCopy.loadRules(root);
  const source = [
    'export const labels = {',
    "  error: 'The issues could not load.',",
    "  loading: 'Loading',",
    '};',
    "Card(h, { status: 'error', errorMessage: 'The visitor counts did not load.' });",
    "$.evolve({ urlError: code === '' ? 'Enter a web address.' : 'That page is already a source.' });",
    ['$.evolve({ codeError: `$', '{code} is not a valid code.` });'].join(''),
    "const view = { loadError: options.loadError ?? 'Could not load' };",
    "a({ error: failed && 'The list could not load.' });",
    "const saveError = 'The note did not save.';",
    'const view = <Alert errorMessage="The rows did not load." />;',
    "const other = <Alert errorMessage={failed ? 'The rows did not load.' : ''} />;",
    "function Card({ errorMessage = 'The card did not load.' }) {}",
    "function show(error = 'The page did not load.') {}",
  ].join('\n');
  expect(CheckCopy.findCopy('a.tsx', source, rules, errorCopy).map(Findings.formatFinding)).toEqual(
    [
      'a.tsx:2: the error "The issues could not load." names no next step. It says what failed but not what to do. Use instead: End with the step that fixes it.',
      'a.tsx:5: the error "The visitor counts did not load." names no next step. It says what failed but not what to do. Use instead: End with the step that fixes it.',
      'a.tsx:6: the error "That page is already a source." names no next step. It says what failed but not what to do. Use instead: End with the step that fixes it.',
      'a.tsx:7: the error "{} is not a valid code." names no next step. It says what failed but not what to do. Use instead: End with the step that fixes it.',
      'a.tsx:8: the error "Could not load" names no next step. It says what failed but not what to do. Use instead: End with the step that fixes it.',
      'a.tsx:9: the error "The list could not load." names no next step. It says what failed but not what to do. Use instead: End with the step that fixes it.',
      'a.tsx:10: the error "The note did not save." names no next step. It says what failed but not what to do. Use instead: End with the step that fixes it.',
      'a.tsx:11: the error "The rows did not load." names no next step. It says what failed but not what to do. Use instead: End with the step that fixes it.',
      'a.tsx:12: the error "The rows did not load." names no next step. It says what failed but not what to do. Use instead: End with the step that fixes it.',
      'a.tsx:13: the error "The card did not load." names no next step. It says what failed but not what to do. Use instead: End with the step that fixes it.',
      'a.tsx:14: the error "The page did not load." names no next step. It says what failed but not what to do. Use instead: End with the step that fixes it.',
    ],
  );
  expect(CheckCopy.findCopy('a.tsx', source, rules, errorCopy)[0]?.id).toBe(
    'check-copy/error-next-action',
  );
});

test('an error string passes when a sentence starts with a next step, and code words, empty strings and other keys pass', async () => {
  await write({ 'tools/copy-rules.yaml': errorRules });
  const { rules, error_copy: errorCopy } = await CheckCopy.loadRules(root);
  const source = [
    "a({ error: 'The list could not load. Check your connection.' });",
    "a({ error: 'Could not load — try again' });",
    "a({ errorMessage: 'Enter a promo code.' });",
    "a({ error: 'That code is not right: check it and try again.' });",
    ['a({ error: `$', '{name} did not save. $', '{}` });'].join(''),
    "a({ error: '' });",
    "a({ error: 'signature_mismatch' });",
    "a({ error: 'error' });",
    "a({ errorTitle: 'Could not load the notes' });",
    "a({ description: 'The notes could not load.' });",
    "a({ error: 'Checked twice, but the list did not load.' });",
  ].join('\n');
  expect(
    CheckCopy.findCopy('a.ts', source, rules, errorCopy).map((finding) => finding.line),
  ).toEqual([11]);
});

test('the project file adds next steps to the managed ones', async () => {
  const source = "a({ error: 'The invoice did not send. Call the front desk.' });\n";
  await write({ 'tools/copy-rules.yaml': errorRules });
  const managedOnly = await CheckCopy.loadRules(root);
  expect(
    CheckCopy.findCopy('a.ts', source, managedOnly.rules, managedOnly.error_copy),
  ).toHaveLength(1);
  await write({
    '.clutch/copy-rules.yaml': 'error_copy:\n  next_actions:\n    - call\n',
  });
  const both = await CheckCopy.loadRules(root);
  expect(both.error_copy?.next_actions).toEqual(['try again', 'check', 'enter', 'call']);
  expect(both.error_copy?.reason).toBe('It says what failed but not what to do.');
  expect(CheckCopy.findCopy('a.ts', source, both.rules, both.error_copy)).toEqual([]);
});

test('error_copy without a reason, or with no next steps, fails with the file and the fix', async () => {
  await write({
    'tools/copy-rules.yaml':
      'error_copy:\n  use_instead: End with the step.\n  next_actions:\n    - retry\n',
  });
  await expect(CheckCopy.loadRules(root)).rejects.toThrow(
    'tools/copy-rules.yaml: `error_copy` needs `reason`, `use_instead` and at least one of `next_actions`.',
  );
  await write({
    'tools/copy-rules.yaml':
      'error_copy:\n  reason: Vague.\n  use_instead: Fix.\n  next_actions: retry\n',
  });
  await expect(CheckCopy.loadRules(root)).rejects.toThrow(
    'tools/copy-rules.yaml: `error_copy.next_actions` is a list.',
  );
});

test('the managed rules accept the next steps that the design system writes', async () => {
  const repo = path.resolve(import.meta.dir, '..');
  const { error_copy: errorCopy } = await CheckCopy.loadRules(repo);
  for (const copy of [
    'The rows could not load. Check your connection.',
    'The chart did not load. Try again in a moment.',
    'The server did not answer. Retry to ask again.',
    'Could not load. Try again',
    'Use capitals, digits and underscores, such as CLINIC_TIMEZONE.',
    'Pick at least one environment.',
  ]) {
    expect([copy, CheckCopy.namesNextAction(copy, errorCopy?.next_actions ?? [])]).toEqual([
      copy,
      true,
    ]);
  }
  expect(
    CheckCopy.namesNextAction('The issues could not load.', errorCopy?.next_actions ?? []),
  ).toBe(false);
});
