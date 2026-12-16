import { existsSync, readFileSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';

import * as DocsFiles from '@tools/docs-files';
import { Option } from 'effect';
import { parse } from 'yaml';

/**
 * A kickoff slot is an HTML comment that starts with `kickoff:`. Kickoff
 * replaces each slot with project content, or defers it to a tracker issue,
 * and then deletes KICKOFF.md. While KICKOFF.md exists, slots are expected.
 * After that, a slot is a gap in the docs, unless it starts with
 * `deferred to <id>:`, where `<id>` names an issue file in `.clutch/issues`
 * that parses, carries that id and is not done. Only that tracker is in the
 * checkout, so CI can check it. A ticket, a GitHub issue or any other id
 * fails.
 */
const slot = /<!--\s*kickoff:\s*(.*?)\s*-->/u;
const deferral = /^deferred to (\S+?):\s/u;
/** The id of a `.clutch/issues` file, as `clutch issues` writes it. */
const issueId = /^CL-\d{3}[a-z]?$/u;

export type Slot = { file: string; line: number; text: string };

export function findSlots(file: string, content: string): Slot[] {
  const slots: Slot[] = [];
  for (const [index, line] of DocsFiles.blankFences(content).split('\n').entries()) {
    const match = slot.exec(DocsFiles.maskInlineCode(line));
    if (match) {
      slots.push({
        file,
        line: index + 1,
        text: Option.getOrThrow(Option.fromUndefinedOr(match[1])),
      });
    }
  }
  return slots;
}

/** The id a slot is deferred to, or null when the slot is open. */
export function deferredTo(text: string): string | null {
  return deferral.exec(text)?.[1] ?? null;
}

export async function checkKickoffSlots(
  root: string,
): Promise<{ pending: boolean; slots: Slot[] }> {
  const slots: Slot[] = [];
  for (const file of await DocsFiles.listDocs(root)) {
    slots.push(...findSlots(file, await DocsFiles.readDoc(root, file)));
  }
  return { pending: existsSync(path.join(root, 'KICKOFF.md')), slots };
}

/** Why a slot may not be deferred to `id`, or null when `id` is an open issue of `.clutch/issues`. */
export function deferralProblem(root: string, id: string): string | null {
  const file = `.clutch/issues/${id}.md`;
  if (!issueId.test(id)) {
    return `${id} is no .clutch/issues id, which is CL- and 3 digits`;
  }
  if (!existsSync(path.join(root, file))) {
    return `${file} does not exist`;
  }
  // The frontmatter block as `clutch issues` reads it, parsed as YAML, so a quoted value counts.
  const yaml = /^---\n([\s\S]*?\n)---\n/u.exec(readFileSync(path.join(root, file), 'utf-8'))?.[1];
  let data: { id?: unknown; status?: unknown } | null = null;
  try {
    data = yaml === undefined ? null : parse(yaml);
  } catch {
    data = null;
  }
  if (data?.id !== id || typeof data.status !== 'string') {
    return `${file} is not an issue with the id ${id} and a status`;
  }
  return data.status === 'done' ? `${id} is done, so fill the slot` : null;
}

/** Why each slot fails once kickoff is done. An open slot fails, and so does one deferred to an id that is no open issue. */
export function slotProblems(root: string, slots: Slot[]): string[] {
  return slots.flatMap((s) => {
    const where = `${s.file}:${s.line}: ${s.text}`;
    const id = deferredTo(s.text);
    const problem = id === null ? null : deferralProblem(root, id);
    if (id === null) {
      return [where];
    }
    return problem ? [`${where} (${problem})`] : [];
  });
}

/** Defers each open slot in `files`, or in every doc, to `id`. Returns the slots it changed. */
export async function deferSlots(root: string, id: string, files: string[] = []) {
  const problem = deferralProblem(root, id);
  if (problem) {
    throw new Error(`--defer takes the id of an open issue in .clutch/issues: ${problem}.`);
  }
  const { slots } = await checkKickoffSlots(root);
  const open = slots.filter(
    (s) => !deferredTo(s.text) && (files.length === 0 || files.includes(s.file)),
  );
  for (const file of new Set(open.map((s) => s.file))) {
    const content = await DocsFiles.readDoc(root, file);
    const lines = content.split('\n');
    for (const s of open.filter((item) => item.file === file)) {
      lines[s.line - 1] = (lines[s.line - 1] ?? '').replace(
        slot,
        `<!-- kickoff: deferred to ${id}: ${s.text} -->`,
      );
    }
    await writeFile(path.join(root, file), lines.join('\n'));
  }
  return open;
}

if (import.meta.main) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { list: { type: 'boolean' }, json: { type: 'boolean' }, defer: { type: 'string' } },
  });
  const root = process.cwd();
  if (values.defer) {
    const changed = await deferSlots(root, values.defer, positionals);
    console.log(`Deferred ${changed.length} slots to ${values.defer}.`);
    process.exit(0);
  }
  const { pending, slots } = await checkKickoffSlots(root);
  const problems = pending ? [] : slotProblems(root, slots);
  if (values.json) {
    console.log(JSON.stringify({ schemaVersion: 1, pending, slots, problems }));
  } else if (values.list) {
    console.log(
      slots.map((s) => `${s.file}:${s.line}: ${s.text}`).join('\n') ||
        'Docs have no kickoff slots.',
    );
  } else if (pending) {
    console.log(`Kickoff has not run. ${slots.length} slots wait for it. See KICKOFF.md.`);
  } else if (problems.length) {
    console.error(
      [
        `Kickoff slot check failed (${problems.length}).`,
        'Write the project content in place of each slot, delete the slot when the project has no such content, or defer it to an open issue: `bun tools/check-kickoff-slots.ts --defer <id> <file>`.',
        '',
        ...problems,
      ].join('\n'),
    );
  } else {
    console.log(
      slots.length
        ? `Each of ${slots.length} slots is deferred to an open issue.`
        : 'Docs have no kickoff slots.',
    );
  }
  if (problems.length) {
    process.exitCode = 1;
  }
}
