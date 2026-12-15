import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import type { ChangedFile } from '@tools/github/bot-rule';
import * as ContractBreaks from '@tools/github/contract-breaks';
import * as Github from '@tools/github/github';
import * as MajorChange from '@tools/github/major-change';
import * as ScreensGate from '@tools/github/screens-gate';
import type { Run } from '@tools/github/stack';
import * as Changeset from '@tools/release/changeset';

/**
 * The gates of a Sprig landing (tools/github/land.ts) that read the merge
 * commit: the risk tier, the owner's holds and the visible-change gate. Each
 * one reuses the rule that the PR flow reads, so a change lands only where a PR
 * of it would merge with no person.
 */

/** Advice for a change that a landing refuses: the PR flow, which has the owner's gates. */
const usePr = 'Open a PR with `bun run pr open` and merge it the normal way.';

/** A landing that a gate refuses. The message says why and what to run instead. */
export class RefusalError extends Error {
  override name = 'RefusalError';
}

/** One changed file of a `clutch risk --json` report. */
type RiskFile = { path: string; tier: string; pattern?: string };

/**
 * The risk tier of the diff from `base` to `head`, by `clutch risk` in `dir`,
 * a checkout of the default branch. So the risk rules and the guardrail list
 * are the default branch's, as the merge judge reads them.
 */
export async function landingTier(run: Run, dir: string, base: string, head: string) {
  const out = await Github.must(
    run,
    ['bun', 'tools/clutch.ts', 'risk', '--base', base, '--head', head, '--json'],
    { cwd: dir },
  );
  const report = JSON.parse(out) as { tier: string; files: RiskFile[] };
  return {
    tier: report.tier,
    files: report.files.filter((file) => file.tier === report.tier),
  };
}

/** The files that the diff from `base` to `head` changes, with the patch of each changeset. */
async function changedFiles(run: Run, base: string, head: string): Promise<ChangedFile[]> {
  const names = await Github.must(run, ['git', 'diff', '--name-only', '--no-renames', base, head]);
  const files: ChangedFile[] = [];
  for (const filename of names.split('\n').filter(Boolean)) {
    const changeset = filename.startsWith('.changeset/') && filename.endsWith('.md');
    const patch = changeset
      ? await Github.must(run, ['git', 'diff', '--no-color', base, head, '--', filename])
      : undefined;
    files.push({ filename, ...(patch === undefined ? {} : { patch }) });
  }
  return files;
}

/**
 * Why the owner decides on the landing, as the merge judge holds a PR for
 * the owner: a weaker journey or budget, a contract break, or a major change.
 * `subjects` are the subjects of the branch's commits, read as PR titles.
 */
async function ownerHolds(
  run: Run,
  facts: { trunk: string; base: string; head: string; subjects: string[] },
  changed: ChangedFile[],
) {
  // Loaded here because it needs TypeScript, and a project's `pr` runs without it.
  const journeys = await import('@tools/github/weaker-journeys');
  const weaker = await journeys.weakerJourneys(run, facts.trunk, facts.head);
  const reasons = weaker.map((reason) => `A journey gets weaker: ${reason}`);
  if (changed.some((file) => file.filename === 'contract.json')) {
    const shown = await run(['git', 'show', `${facts.head}:contract.json`]);
    const breaks = shown.ok ? ContractBreaks.breaksOf(shown.out, facts.head) : [];
    reasons.push(...breaks.map((name) => `The contract snapshot names the break ${name}.`));
  }
  const major = [
    ...facts.subjects
      .filter((subject) => Changeset.bumpOf(subject) === 'major')
      .map((subject) => `the commit "${subject}" has "!" before the colon`),
    ...MajorChange.majorChangesets(changed),
  ];
  if (major.length > 0) {
    reasons.push(`The change is major: ${major.join(', and ')}.`);
  }
  return reasons;
}

/**
 * Refuses a landing that a PR would not merge without a person: a tier above
 * `reach`, a hold for the owner, or a change that a user can see, which keeps
 * the screens and direction gates of the PR flow. `yaml` is the default
 * branch's clutch.yaml.
 */
export async function gate(
  run: Run,
  facts: { trunk: string; base: string; head: string; subjects: string[]; yaml: string },
  risk: { tier: string; files: RiskFile[]; landable: boolean; reach: string },
) {
  if (!risk.landable) {
    const files = risk.files.map((file) => `  ${file.path}  (${file.pattern ?? 'unmatched'})`);
    throw new RefusalError(
      [
        `The landing is risk/${risk.tier}, above sprig.land: ${risk.reach}. ${usePr}`,
        ...files,
      ].join('\n'),
    );
  }
  const changed = await changedFiles(run, facts.base, facts.head);
  const holds = await ownerHolds(run, facts, changed);
  if (holds.length > 0) {
    throw new RefusalError(
      [`The owner decides on this change. ${usePr}`, ...holds.map((hold) => `- ${hold}`)].join(
        '\n',
      ),
    );
  }
  const visible = ScreensGate.visibleFiles(
    changed.map((file) => file.filename),
    ScreensGate.screensConfig(facts.yaml),
  );
  if (visible.length > 0) {
    throw new RefusalError(
      [
        `The change is one a user can see, so it keeps the screens and direction gates of a PR. ${usePr}`,
        ...visible.map((file) => `  ${file}`),
      ].join('\n'),
    );
  }
}

/** The local evidence of one landing. */
export type LandRecord = {
  sha: string;
  base: string;
  branch: string;
  issue?: string;
  tier: string;
  checkSeconds: number;
  landedAt: string;
};

/** Writes `<git common dir>/sprig/landings/<sha>.json`. Returns its path. */
export async function writeRecord(commonDir: string, record: LandRecord) {
  const dir = path.join(commonDir, 'sprig', 'landings');
  await mkdir(dir, { recursive: true });
  const file = path.join(dir, `${record.sha}.json`);
  await writeFile(file, `${JSON.stringify(record, null, 2)}\n`);
  return file;
}
