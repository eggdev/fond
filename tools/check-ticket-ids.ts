import { readFile } from 'node:fs/promises';
import path from 'node:path';

import * as Findings from '@tools/findings';
import type { Finding } from '@tools/findings';
import { parse } from 'yaml';

/**
 * Shipped code names no ticket of the project, such as `CL-920`. A reader of
 * the product has no tracker to look the ticket up in, so a comment gives the
 * reason in place. The tracker, the changelog, the docs and the changesets may
 * name tickets: they lie outside the folders this reads.
 *
 * It reads the source files under `apps/`, `packages/` and `features/`. It
 * skips `apps/cli`: the CLI's issue ids are `CL-NNN` by design, so its
 * messages and tests name them as examples. The prefix is `tickets.prefix`
 * in clutch.yaml.
 */
const check = 'check-ticket-ids';
const sourceFiles = '{apps,packages,features}/**/*.{ts,tsx,js,jsx,mjs,cjs,css,sql,html}';
const skipped = /(?:^|\/)(?:node_modules|out-tsc|dist|build|coverage|\.nx)\//u;

const escape = (text: string) => text.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`);

/** `tickets.prefix` of clutch.yaml in `root`, or `CL` when it names none. */
export async function ticketPrefix(root: string) {
  const text = await readFile(path.join(root, 'clutch.yaml'), 'utf-8').catch(() => '');
  const prefix = (parse(text) as { tickets?: { prefix?: unknown } } | null)?.tickets?.prefix;
  return typeof prefix === 'string' && prefix ? prefix : 'CL';
}

/** Each line of `content` that names a ticket with `prefix`. */
export function findTicketIds(file: string, content: string, prefix: string): Finding[] {
  const pattern = new RegExp(String.raw`\b${escape(prefix)}-\d+`, 'u');
  return content.split('\n').flatMap((text, index) => {
    const match = pattern.exec(text);
    return match
      ? [
          {
            id: `${check}/ticket-in-source`,
            file,
            line: index + 1,
            problem: `names ticket ${match[0]}.`,
            fix: 'Say the reason in place. The tracker and the docs may name the ticket.',
          },
        ]
      : [];
  });
}

/** The findings of the source files in `root`, by file and line. */
export async function checkTicketIds(root: string): Promise<Finding[]> {
  const prefix = await ticketPrefix(root);
  const findings: Finding[] = [];
  for await (const file of new Bun.Glob(sourceFiles).scan({ cwd: root })) {
    if (skipped.test(file) || file.startsWith('apps/cli/')) {
      continue;
    }
    findings.push(...findTicketIds(file, await readFile(path.join(root, file), 'utf-8'), prefix));
  }
  return findings.toSorted((a, b) => a.file.localeCompare(b.file) || (a.line ?? 0) - (b.line ?? 0));
}

if (import.meta.main) {
  // It writes no findings file while it is observed: `validate --json` runs only blocking targets.
  const findings = await checkTicketIds(process.cwd());
  if (findings.length > 0) {
    console.error(
      [
        `Ticket ids check failed (${findings.length}).`,
        'Shipped code names no ticket. See docs/contributing/setup/checks.md.',
        '',
        ...findings.map(Findings.formatFinding),
      ].join('\n'),
    );
    process.exitCode = 1;
  } else {
    console.log('Ticket ids check passed.');
  }
}
