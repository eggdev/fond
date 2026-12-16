import { lstat, readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { LineCounter, isMap, isSeq, parseDocument } from 'yaml';

import * as Signals from '@/design-signals';
import type { Rule, Source } from '@/design-signals';

const intent = 'docs/contributing/project-intent.md';
const registry = 'docs/contributing/architecture/primitives.yaml';
type Location = { file: string; line: number };
type Invariant = Location & {
  summary: string;
  id?: string;
  journey?: string;
  docs?: string[];
  proof?: string[];
};
type Finding = Location & { id: Rule; source: 'guidance' | 'implementation'; remedy: string };
type Evidence = Location & { topic: Rule };
/** Only active product guidance, UI source and tests. Skip generated trees and private benchmark outputs. */
const roots = new Set([
  'docs',
  'features',
  'apps',
  'packages',
  'src',
  'app',
  'components',
  'tests',
  'e2e',
  '.agents',
  'web',
  'native',
]);
const ignore = new Set([
  'node_modules',
  'dist',
  'build',
  'coverage',
  'out-tsc',
  'generated',
  'vendor',
  'fixtures',
  '__snapshots__',
  'product-benchmarks',
  'benchmarks',
  'proposals',
  'decisions',
  'test-results',
]);
function classify(file: string): Source | undefined {
  if (
    /^(?:AGENTS|DESIGN|KICKOFF)\.md$/u.test(file) ||
    file === intent ||
    file === registry ||
    /^(?:docs\/(?:design\/|principles\/product-bar|contributing\/review)|\.agents\/skills\/(?:kickoff|design-proposal|verify)\/).*\.md$/u.test(
      file,
    )
  ) {
    return 'guidance';
  }
  if (
    /^(?:docs|\.agents|apps\/(?:cli|api|local-ci))\/|\/gallery[-/]|\.d\.ts$|\.meta\.ts$/u.test(file)
  ) {
    return;
  }
  if (
    file.startsWith('packages/design-system/') &&
    !/overlay|drawer|header|navigation|shell|sheet|screen|chat|assistant|row|list|toolbar|detail/iu.test(
      file,
    )
  ) {
    return;
  }
  if (!/\.(?:[cm]?[jt]sx?|css|swift|kt|vue|svelte|html?|dart|ya?ml)$/u.test(file)) {
    return;
  }
  if (/(?:^|\/)(?:journeys|__tests__|tests|e2e)\/|\.(?:test|spec|journey|pw)\./u.test(file)) {
    return 'tests';
  }
  if (/\.ya?ml$/u.test(file)) {
    return;
  }
  if (
    /^(?:features|packages)\//u.test(file) &&
    !/\/(?:web|ui|screens|native|components|design-system)\//u.test(file)
  ) {
    return;
  }
  if (!file.includes('/') && !/^(?:app|index|main)\./iu.test(file)) {
    return;
  }
  return 'implementation';
}

function intentList(lines: string[]): Invariant[] {
  const found: Invariant[] = [];
  let active = false;
  for (let index = 0; index < lines.length; index++) {
    const text = lines[index] ?? '';
    if (/^#{1,2}\s/u.test(text)) {
      active = /^## Hard invariants\b/iu.test(text);
    }
    if (!active || !/^\s*(?:\d+[.)]|[-*])\s+/u.test(text)) {
      continue;
    }
    const line = index + 1;
    const summary = [text];
    while (/^\s+(?!(?:\d+[.)]|[-*])\s)\S/u.test(lines[index + 1] ?? '')) {
      index++;
      summary.push(lines[index] ?? '');
    }
    found.push({ file: intent, line, summary: summary.join(' ').replaceAll(/\s+/gu, ' ').trim() });
  }
  return found;
}

function declared(source: string, gaps: string[]): Invariant[] {
  const lines = new LineCounter();
  const doc = parseDocument(source, { lineCounter: lines });
  const records = doc.get('invariants');
  if (doc.errors.length || !isSeq(records)) {
    gaps.push(`Check the invariants list in ${registry}. It could not be read.`);
    return [];
  }
  const found: Invariant[] = [];
  for (const entry of records.items) {
    if (
      !isMap(entry) ||
      typeof entry.get('id') !== 'string' ||
      typeof entry.get('summary') !== 'string'
    ) {
      gaps.push(`Incomplete invariant in ${registry}. Check its id and summary.`);
      continue;
    }
    const docs = entry.get('docs');
    const links = isSeq(docs)
      ? docs.items.map((_, i) => docs.get(i)).filter((v): v is string => typeof v === 'string')
      : [];
    const journey = entry.get('journey');
    found.push({
      file: registry,
      line: lines.linePos(entry.range?.[0] ?? 0).line,
      id: String(entry.get('id')),
      summary: String(entry.get('summary')),
      docs: links,
      journey: typeof journey === 'string' ? journey : '',
    });
  }
  return found;
}

/** Evidence is a reading list. A matching filename or test mention cannot establish runtime behavior. */
export async function designAudit(root: string) {
  const findings: Finding[] = [];
  const invariants: Invariant[] = [];
  const references: Evidence[] = [];
  const coverage = { guidance: 0, implementation: 0, tests: 0, skipped: 0 };
  const gaps: string[] = [];
  const journeys = new Map<string, string[]>();
  const seen = new Set<string>();
  const unsupported = new Map<string, string>();
  let remaining = 64 * 1024 * 1024;
  let entries = 40_000;
  function collectLines(file: string, lines: string[], kind: Exclude<Source, 'tests'>) {
    if (file === intent) {
      invariants.push(...intentList(lines));
    }
    let mistakes = 0;
    let header = false;
    let block = '';
    for (const [index, raw] of lines.entries()) {
      const line = index + 1;
      if (kind === 'guidance') {
        mistakes = Signals.mistakeDepth(raw, mistakes);
      }
      if (mistakes || raw.length > 1500 || /^\s*(?:\/\/|<!--)/u.test(raw)) {
        continue;
      }
      if (kind === 'implementation' && file.endsWith('.tsx')) {
        if (/^\s*(?:export\s+)?(?:default\s+)?(?:function|const|class)\b/u.test(raw)) {
          header = false;
        }
        for (const _match of raw.matchAll(/<(?:App|Page|Screen|Navigation)Header\b/gu)) {
          if (header) {
            findings.push({
              file,
              line,
              id: 'header-count',
              source: kind,
              remedy: Signals.remedies['header-count'],
            });
            break;
          }
          header = true;
        }
      }
      const clauses = kind === 'guidance' ? raw.split(/[.!?;]\s+/u) : [raw];
      const context = block;
      for (const id of new Set(
        clauses.flatMap((clause) => Signals.signals(file, clause, kind, context)),
      )) {
        findings.push({ file, line, id, source: kind, remedy: Signals.remedies[id] });
      }
      if (kind === 'implementation' && /\.(?:[cm]?[jt]s|css|vue|svelte|html?)$/u.test(file)) {
        block = Signals.styleBlock(block, raw);
      }
    }
  }
  function inspect(file: string, source: string, kind: Source) {
    if (file === registry) {
      invariants.push(...declared(source, gaps));
      return;
    }
    const lines = source.split(/\r?\n/u);
    if (kind === 'tests') {
      const name =
        /^features\/[^/]+\/journeys\/([^/]+)\.(?:journey\.ts|pw\.ts|maestro\.ya?ml)$/u.exec(
          file,
        )?.[1];
      if (name) {
        journeys.set(name, [...(journeys.get(name) ?? []), file]);
      }
      for (const [topic, pattern] of Signals.topics) {
        const index = lines.findIndex((line) => pattern.test(line));
        if (index !== -1) {
          references.push({ file, line: index + 1, topic });
        }
      }
      return;
    }
    collectLines(file, lines, kind);
  }
  async function scan(folder: string) {
    const files = await readdir(path.join(root, folder), { withFileTypes: true });
    for (const item of files.toSorted((a, b) => a.name.localeCompare(b.name, 'en'))) {
      const file = folder ? `${folder}/${item.name}` : item.name;
      if (--entries < 0) {
        return;
      }
      if (item.isDirectory()) {
        if (
          !ignore.has(item.name) &&
          (folder ? !item.name.startsWith('.') : roots.has(item.name))
        ) {
          if (file.split('/').length > 20) {
            coverage.skipped++;
          } else {
            await scan(file);
          }
        }
        continue;
      }
      if (item.isSymbolicLink()) {
        coverage.skipped++;
        continue;
      }
      if (
        /^(?:app|apps|features|src|web|native|components)\/.+\.(?:py|rb|php|erb|heex|java|cs|razor)$/iu.test(
          file,
        )
      ) {
        const ext = path.extname(file);
        if (!unsupported.has(ext)) {
          unsupported.set(ext, file);
        }
      }
      const kind = classify(file);
      if (!kind || !item.isFile()) {
        continue;
      }
      const target = path.join(root, file);
      const { size } = await lstat(target);
      if (size > 512 * 1024 || size > remaining) {
        coverage.skipped++;
        continue;
      }
      remaining -= size;
      const source = await readFile(target, 'utf-8');
      coverage[kind]++;
      seen.add(file);
      inspect(file, source, kind);
    }
  }
  const stat = await lstat(root);
  if (!stat.isDirectory()) {
    throw new Error('Choose a project directory with --root.');
  }
  await scan('');
  for (const item of invariants) {
    if (item.file !== registry) {
      continue;
    }
    item.proof = journeys.get(item.journey ?? '') ?? [];
    if (!item.proof.length) {
      gaps.push(`${item.id}: no journey located for ${item.journey || 'the missing journey ID'}.`);
    }
    if (!item.docs?.length) {
      gaps.push(`${item.id}: no documentation link in the registry.`);
    }
  }
  for (const [ext, file] of unsupported) {
    gaps.push(
      `Inspect ${ext} files manually, including ${file}. This language is outside the scan.`,
    );
  }
  for (const file of [
    'DESIGN.md',
    'docs/design/ux.md',
    'docs/design/interaction-defaults.md',
    intent,
    registry,
  ]) {
    if (!seen.has(file)) {
      gaps.push(`Not scanned or missing: ${file}`);
    }
  }
  if (!invariants.some((item) => item.file === intent)) {
    gaps.push('No hard invariant list found in project intent. Confirm the owner’s guarantees.');
  }
  if (!invariants.some((item) => item.file === registry)) {
    gaps.push('No invariants found in the primitives registry. Map guarantees to journeys.');
  }
  if (!coverage.implementation) {
    gaps.push('No supported UI source found. Inspect the project structure.');
  }
  if (!coverage.tests) {
    gaps.push('No supported tests found. Locate the affected journeys.');
  }
  if (coverage.skipped || entries < 0) {
    gaps.push('Partial scan. Check skipped links, oversized files or traversal limits.');
  }
  const evidence = Signals.topics.flatMap(([topic]) =>
    references
      .filter((ref) => ref.topic === topic)
      .toSorted(
        (a, b) => Number(b.file.includes('/journeys/')) - Number(a.file.includes('/journeys/')),
      )
      .slice(0, 3),
  );
  return {
    schemaVersion: 1,
    findings,
    invariants,
    evidence,
    coverage,
    gaps,
    review: Signals.review,
  };
}
