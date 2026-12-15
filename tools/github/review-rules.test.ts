import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import * as ReviewRules from '@tools/github/review-rules';

const root = path.resolve(import.meta.dir, '../..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf-8');
const realPage = read(ReviewRules.reviewPage);

const diffOf = (changes: { file: string; lines?: string[]; deleted?: boolean }[]) =>
  changes
    .map(({ file, lines = ['+x'], deleted }) =>
      [
        `diff --git a/${file} b/${file}`,
        ...(deleted ? ['deleted file mode 100644'] : []),
        `--- a/${file}`,
        deleted ? '+++ /dev/null' : `+++ b/${file}`,
        '@@ -1 +1 @@',
        ...lines,
      ].join('\n'),
    )
    .join('\n');

const namesFor = (diff: string) => {
  const parsed = ReviewRules.parseDiff(diff);
  return ReviewRules.parsePage(realPage)
    .rules.filter((rule) => ReviewRules.applies(rule.trigger, parsed, read))
    .map((rule) => rule.name);
};

describe('the real review page', () => {
  test('gives each rule a readable Trigger: line and a Because: line', () => {
    expect(ReviewRules.parsePage(realPage).rules.length).toBeGreaterThanOrEqual(14);
    expect(ReviewRules.formProblems(realPage)).toEqual([]);
  });

  test('fails the form when one rule loses its Trigger: or Because: line', () => {
    const noTrigger = realPage.replace(/^ {2}Trigger: files `\*\*\/\*fingerprint\*`\.$/mu, '');
    const noBecause = realPage.replace(/^ {2}Because: \[test the workflow\].*$/mu, '');
    expect(noTrigger).not.toBe(realPage);
    expect(noBecause).not.toBe(realPage);
    expect(ReviewRules.formProblems(noTrigger)).toEqual([
      'A changed native fingerprint with no native change has no Trigger: line',
    ]);
    expect(ReviewRules.formProblems(noBecause)).toEqual(['An untyped fake has no Because: line']);
  });

  test('fails the form for a section with no rule item and for prose after the rules', () => {
    const noItem = realPage.replace(
      '## Add or remove a rule',
      '## Speed\n\nFlag a slow loop.\n\n$&',
    );
    expect(ReviewRules.formProblems(noItem)).toEqual(['Speed has no rule item']);
    const after = realPage.replace('## Tests', 'Flag a new sleep in a test.\n\n$&');
    expect(ReviewRules.formProblems(after)).toEqual([
      'prose after the rules is dropped: Principles that no check holds: Flag a new sleep in a test.',
    ]);
  });

  test('a docs-only diff triggers only the rules that match docs', () => {
    expect(namesFor(diffOf([{ file: 'docs/contributing/setup/index.md' }]))).toEqual([
      'A weaker check',
      'A hard invariant',
    ]);
  });

  test('a deleted test file triggers the rule about a weaker or deleted test', () => {
    const names = namesFor(
      diffOf([{ file: 'tools/foo.test.ts', lines: ['-test()'], deleted: true }]),
    );
    expect(names).toContain('A weaker or deleted test');
  });

  test('a guardrail file triggers its rule through the listed patterns', () => {
    expect(namesFor(diffOf([{ file: 'oxlint.config.ts' }]))).toContain('A changed guardrail file');
  });

  test('prints the finding levels and the matched rules for the reviewer', () => {
    const out = ReviewRules.selectRules(
      realPage,
      ReviewRules.parseDiff(diffOf([{ file: 'docs/a.md' }])),
      read,
    );
    expect(out).toContain('## Finding levels');
    expect(out).toContain('## Owner findings');
    expect(out).toContain('- **A weaker check**');
    expect(out).not.toContain('- **Keyboard first.**');
    expect(out).toContain('Not triggered by this diff:');
  });
});

describe('parseTrigger', () => {
  test('reads each group form', () => {
    expect(ReviewRules.parseTrigger('each pull request. Any file.')).toEqual({ kind: 'always' });
    expect(ReviewRules.parseTrigger('files `a/**`, `*.md`; lines `foo`. A note.')).toEqual({
      kind: 'groups',
      groups: [
        { kind: 'files', globs: ['a/**', '*.md'] },
        { kind: 'lines', lines: ['foo'] },
      ],
    });
    expect(ReviewRules.parseTrigger('files except `**/*.md` with lines `a.b`.')).toEqual({
      kind: 'groups',
      groups: [{ kind: 'except', globs: ['**/*.md'], lines: ['a.b'] }],
    });
    expect(ReviewRules.parseTrigger('files listed in `x.json`.')).toEqual({
      kind: 'groups',
      groups: [{ kind: 'listed', file: 'x.json' }],
    });
  });

  test('marks a trigger it cannot read, which then applies always', () => {
    const texts = ['some paths', 'files a/**.', 'files `a`; lines.', 'lines `a` with lines `b`.'];
    for (const text of texts) {
      const trigger = ReviewRules.parseTrigger(text);
      expect(trigger).toEqual({ kind: 'unreadable' });
      expect(ReviewRules.applies(trigger, { files: [], lines: [] }, read)).toBe(true);
    }
  });
});

describe('applies', () => {
  const diff = ReviewRules.parseDiff(
    diffOf([
      { file: 'docs/a.md', lines: ['+add a timeout'] },
      { file: 'src/b.ts', lines: ['-const x = 1'] },
    ]),
  );

  test('matches files, files except, lines in matching files, and an unreadable list', () => {
    expect(diff.files).toEqual(['docs/a.md', 'src/b.ts']);
    expect(ReviewRules.applies(ReviewRules.parseTrigger('files `src/**`.'), diff, read)).toBe(true);
    expect(ReviewRules.applies(ReviewRules.parseTrigger('files `apps/**`.'), diff, read)).toBe(
      false,
    );
    expect(
      ReviewRules.applies(
        ReviewRules.parseTrigger('files except `**/*.md`, `src/**`.'),
        diff,
        read,
      ),
    ).toBe(false);
    expect(
      ReviewRules.applies(
        ReviewRules.parseTrigger('files except `**/*.md` with lines `TIMEOUT`.'),
        diff,
        read,
      ),
    ).toBe(false);
    expect(
      ReviewRules.applies(
        ReviewRules.parseTrigger('files `**/*.md` with lines `TIMEOUT`.'),
        diff,
        read,
      ),
    ).toBe(true);
    expect(
      ReviewRules.applies(ReviewRules.parseTrigger('files listed in `no-such.json`.'), diff, read),
    ).toBe(true);
  });

  test('takes the old path of a renamed file', () => {
    const renamed = ReviewRules.parseDiff('diff --git a/x.test.ts b/y.ts\nrename from x.test.ts\n');
    expect(renamed.files.toSorted()).toEqual(['x.test.ts', 'y.ts']);
  });
});

/** Each rule, and diffs that it must match: a path, or a path and an added line after `: `. */
const widened: Record<string, string[]> = {
  'A weaker or deleted test': [
    'f/journeys/a.journey.ts',
    'a/__snapshots__/a.snap',
    'f/__screenshots__/a.png',
  ],
  'A second door': ['.github/workflows/ci.yml', 'factory/jobs/sync.ts'],
  'A layout for one width': ['p/a.ts: "lg:flex-row"', 'p/a.ts: @media (width > 40rem)', 'p/a.scss'],
  'Keyboard first': ['p/keys.ts: if (event.key === "k")'],
  'A delete with no name guard': [
    'scripts/a.ts: purge(name)',
    'a/x.ts: api.remove(id)',
    'p/x.ts: DROP TABLE a',
  ],
  'An untyped fake': ['p/StripeFake.ts', 'p/__mocks__/stripe.ts', 'p/mail-stub.ts'],
  'A new escape hatch': ['a/x.ts: // nolint: unused'],
  'A changed native fingerprint with no native change': ['apps/app/fingerprint.config.cjs'],
  'A server render': ['packages/ui/vite.config.ts'],
  'Fix the root bottleneck': ['a/x.ts: const ttl = 60'],
  'A changed guardrail file': ['.github/workflows/ci.yml'],
};

describe('the widened triggers', () => {
  for (const [rule, changes] of Object.entries(widened)) {
    for (const change of changes) {
      test(`${rule}: ${change}`, () => {
        const [file = '', line] = change.split(': ');
        const diff = diffOf([{ file, ...(line === undefined ? {} : { lines: [`+${line}`] }) }]);
        expect(namesFor(diff)).toContain(rule);
      });
    }
  }
});
