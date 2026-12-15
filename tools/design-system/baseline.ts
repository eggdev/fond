import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import * as ComponentPolicyMjs from '@tools/lint/component-policy.mjs';

/**
 * The design baseline: the old findings of the design lint and of
 * tools/check-design-system.ts, by file, rule and the source text of each
 * finding, with a count. It never keys by line, so an edit above an old
 * finding keeps its entry, and one more copy of the same text still fails. A
 * local run lowers each count to what is still there. CI fails on a new
 * finding and on a count above what is still there, so a fix commits the
 * smaller baseline. See docs/contributing/setup/checks.md#design-baseline.
 */

/** File, then rule, then text, then count. */
export type Counts = Record<string, Record<string, Record<string, number>>>;

/** One finding, named by its file, rule and text. */
export type Located = {
  readonly file: string;
  readonly rule: string;
  readonly text: string;
  readonly line?: number | undefined;
  readonly problem: string;
  readonly fix: string;
};

/** The lint plugins whose findings the baseline holds: the design lint and the common UI mistakes. */
const designPlugins = new Set(['repo-components', 'repo-classes', 'repo-ui']);

/** The committed baseline, or none. */
export function readBaseline(root: string): Counts {
  const file = path.join(root, ComponentPolicyMjs.baselineFile);
  if (!existsSync(file)) {
    return {};
  }
  const data = JSON.parse(readFileSync(file, 'utf-8')) as { findings?: Counts };
  return data.findings ?? {};
}

/** Formats JSON as the repository's formatter does, so format-check accepts a written file. */
export function formatJson(target: string, data: unknown) {
  const formatted = Bun.spawnSync(
    ['bun', 'x', '--no-install', 'oxfmt', '--stdin-filepath', target],
    { stdin: new TextEncoder().encode(JSON.stringify(data)) },
  );
  if (formatted.exitCode !== 0) {
    throw new Error(formatted.stderr.toString());
  }
  return formatted.stdout.toString();
}

/** Writes the baseline with every key sorted. An empty baseline is still written, as `{}`. */
export function writeBaseline(root: string, counts: Counts) {
  const findings = Object.fromEntries(
    Object.keys(counts)
      .toSorted()
      .map((file) => [
        file,
        Object.fromEntries(
          Object.keys(counts[file] ?? {})
            .toSorted()
            .map((rule) => [
              rule,
              Object.fromEntries(
                Object.entries(counts[file]?.[rule] ?? {}).toSorted(([a], [b]) =>
                  a.localeCompare(b),
                ),
              ),
            ]),
        ),
      ]),
  );
  writeFileSync(
    path.join(root, ComponentPolicyMjs.baselineFile),
    formatJson(ComponentPolicyMjs.baselineFile, {
      schemaVersion: 1,
      about:
        'Old design findings by file, rule and text. `bun tools/check-design-system.ts` lowers each count; it never raises one. See docs/contributing/setup/checks.md#design-baseline.',
      findings,
    }),
  );
}

/** The counts of a list of findings. */
export function tally(findings: ReadonlyArray<Located>): Counts {
  const counts: Counts = {};
  for (const { file, rule, text } of findings) {
    counts[file] ??= {};
    counts[file][rule] ??= {};
    counts[file][rule][text] = (counts[file][rule][text] ?? 0) + 1;
  }
  return counts;
}

/** Each entry of the baseline that is above what is still there. */
export type Stale = {
  readonly file: string;
  readonly rule: string;
  readonly text: string;
  readonly from: number;
  readonly to: number;
};

/**
 * Compares the findings now with the baseline, for the files and rules that
 * `checked` says this run looked at. A finding beyond its entry's count is
 * new. An entry above the count now is stale. `next` is the baseline with each
 * stale count lowered, and it never raises a count.
 */
export function compareBaseline(
  baseline: Counts,
  findings: ReadonlyArray<Located>,
  checked: (file: string, rule: string) => boolean,
) {
  const present = tally(findings);
  const added: Located[] = [];
  const stale: Stale[] = [];
  const seen = new Map<string, number>();
  for (const finding of findings) {
    const key = JSON.stringify([finding.file, finding.rule, finding.text]);
    const count = (seen.get(key) ?? 0) + 1;
    seen.set(key, count);
    if (count > (baseline[finding.file]?.[finding.rule]?.[finding.text] ?? 0)) {
      added.push(finding);
    }
  }
  const next: Counts = {};
  for (const [file, rules] of Object.entries(baseline)) {
    for (const [rule, texts] of Object.entries(rules)) {
      for (const [text, from] of Object.entries(texts)) {
        const to = checked(file, rule) ? Math.min(from, present[file]?.[rule]?.[text] ?? 0) : from;
        if (to < from) {
          stale.push({ file, rule, text, from, to });
        }
        if (to > 0) {
          next[file] ??= {};
          next[file][rule] ??= {};
          next[file][rule][text] = to;
        }
      }
    }
  }
  return { added, stale, next };
}

/** The number of entries and their total count for each rule, most first. */
export function ruleTotals(counts: Counts) {
  const totals = new Map<string, number>();
  for (const rules of Object.values(counts)) {
    for (const [rule, texts] of Object.entries(rules)) {
      totals.set(
        rule,
        (totals.get(rule) ?? 0) + Object.values(texts).reduce((sum, count) => sum + count, 0),
      );
    }
  }
  return [...totals].toSorted(([a, x], [b, y]) => y - x || a.localeCompare(b));
}

type Diagnostic = {
  code: string;
  message: string;
  filename: string;
  labels?: { span: { offset: number; length: number; line: number } }[];
};

/**
 * Runs the design lint on `files` with every finding reported, as
 * `REPO_LINT_ALL=1` asks, and names each finding by the source text of its
 * span, as the lint rule's baseline does. Oxlint's spans count UTF-8 bytes.
 */
export function lintFindings(root: string, files: ReadonlyArray<string>): Located[] {
  const existing = files.filter((file) => existsSync(path.join(root, file)));
  if (existing.length === 0) {
    return [];
  }
  const run = Bun.spawnSync(
    [
      path.join(root, 'node_modules/.bin/oxlint'),
      '-c',
      path.join(root, 'oxlint.config.ts'),
      '--format',
      'json',
      ...existing,
    ],
    { cwd: root, env: { ...process.env, REPO_LINT_ALL: '1' } },
  );
  const output = run.stdout.toString();
  if (!output.trim().startsWith('{')) {
    throw new Error(`The design lint did not run: ${run.stderr.toString() || output}`);
  }
  const sources = new Map<string, Buffer>();
  const found: Located[] = [];
  for (const item of (JSON.parse(output) as { diagnostics: Diagnostic[] }).diagnostics) {
    const match = /^([\w-]+)\((.+)\)$/u.exec(item.code);
    const span = item.labels?.[0]?.span;
    if (!match?.[1] || !designPlugins.has(match[1]) || !span) {
      continue;
    }
    const file = path.relative(root, path.resolve(root, item.filename)).split(path.sep).join('/');
    if (!sources.has(file)) {
      sources.set(file, readFileSync(path.join(root, file)));
    }
    const bytes = sources.get(file) ?? Buffer.alloc(0);
    found.push({
      file,
      rule: `${match[1]}/${match[2]}`,
      text: ComponentPolicyMjs.baselineText(
        bytes.subarray(span.offset, span.offset + span.length).toString(),
      ),
      line: span.line,
      problem: item.message,
      fix: '',
    });
  }
  return found;
}
