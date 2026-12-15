import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';

import * as prompts from '@clack/prompts';
import { Document } from 'yaml';

import * as ClutchCheckout from '@/clutch-checkout';
import { commandResult } from '@/command-result';
import * as Baseline from '@/doctor/baseline';
import * as Detect from '@/doctor/detect';
import * as Format from '@/format';
import * as Git from '@/git';
import * as InstallTemplate from '@/install-template';
import { loadTemplateSource } from '@/install/source';
import * as Render from '@/issues/render';
import * as Release from '@/release';

const trackerReadme = `# Tracker

One Markdown file per issue lives in \`issues/\`. \`TRACKER.md\` is generated from
them by \`clutch issues --write\`, which each release runs on the default
branch. Edit and commit the issue files, never \`TRACKER.md\`.
File a new issue with \`clutch issues new\`. See
\`.agents/skills/deliver/references/commands.md\` for every repeatable command.
`;

/** Seed files required by an adopting project's tooling. */
const toolingSeeds = ['.clutch/risk.yaml', '.changeset/README.md'];

async function templateRepo(template: string) {
  const url = await Git.git(template, 'remote', 'get-url', 'origin');
  const match = /[:/]([\w.-]+\/[\w.-]+?)(?:\.git)?$/u.exec(url.out);
  return match?.[1] ?? 'eggdev/clutch';
}

async function write(root: string, file: string, content: string) {
  await mkdir(path.dirname(path.join(root, file)), { recursive: true });
  await writeFile(path.join(root, file), content);
}

/** `clutch.yaml` for a new adopter. A core gap gets a placeholder waiver that the owner replaces. */
function configText(input: {
  project: string;
  repo: string;
  decisions: globalThis.Record<string, unknown>;
}) {
  const doc = new Document({
    schemaVersion: 1,
    project: input.project,
    template: { repo: input.repo },
    capabilities: input.decisions,
  });
  doc.commentBefore =
    ' How this repository adopts Clutch. Replace each "Decide during adoption." waiver\n with a real reason and an issue, or adopt the capability. See clutch doctor --check.';
  return doc.toString();
}

async function run(args: string[], cwd: string, template: string): Promise<number> {
  const { values } = parseArgs({
    args,
    options: {
      root: { type: 'string' },
      yes: { type: 'boolean' },
    },
  });
  const root = await Git.gitOrThrow(
    path.resolve(cwd, values.root ?? '.'),
    'rev-parse',
    '--show-toplevel',
  );
  if (await Bun.file(path.join(root, 'clutch.yaml')).exists()) {
    throw new Error(`${root} already has clutch.yaml. Use clutch doctor instead.`);
  }
  if (!values.yes) {
    const go = await prompts.confirm({ message: `Adopt Clutch in ${root}?` });
    if (go !== true) {
      console.log('Nothing changed.');
      return 0;
    }
  }
  const release = await Release.latestRelease(template);
  const registry = await ClutchCheckout.capabilityRegistry();
  const entries = registry.capabilities ?? [];
  const detections = await Detect.detect(root, entries);
  const byId = new Map(detections.map((item) => [item.id, item.status]));
  const decisions: globalThis.Record<string, unknown> = {};
  for (const entry of entries) {
    const status = byId.get(entry.id);
    if (status === 'present') {
      decisions[entry.id] = 'adopted';
    } else if (entry.level === 'core' && status !== 'unknown') {
      decisions[entry.id] = { status: 'waived', reason: 'Decide during adoption.' };
    }
  }
  await write(
    root,
    'clutch.yaml',
    configText({
      project: path.basename(root),
      repo: await templateRepo(template),
      decisions,
    }),
  );
  const written = ['clutch.yaml'];
  const source = await loadTemplateSource(template, release);
  for (const file of toolingSeeds) {
    const seed = source.seed.get(file);
    if (seed && !(await Bun.file(path.join(root, file)).exists())) {
      await write(root, file, seed.content.toString());
      written.push(file);
    }
  }
  if (!(await Bun.file(path.join(root, InstallTemplate.freshChangelog.path)).exists())) {
    await write(root, InstallTemplate.freshChangelog.path, InstallTemplate.freshChangelog.text);
    written.push(InstallTemplate.freshChangelog.path);
  }
  await write(root, '.clutch/README.md', trackerReadme);
  await mkdir(path.join(root, '.clutch/issues'), { recursive: true });
  await write(root, '.clutch/issues/.gitkeep', '');
  await write(
    root,
    '.clutch/TRACKER.md',
    await Format.formatText(root, '.clutch/TRACKER.md', `${Render.renderTracker([])}\n`),
  );
  await Baseline.writeBaseline(root, Baseline.nextBaseline(detections));
  written.push(
    '.clutch/README.md',
    '.clutch/issues/',
    '.clutch/TRACKER.md',
    '.clutch/doctor-baseline.json',
  );
  const waived = Object.values(decisions).filter((value) => typeof value === 'object').length;
  console.log(
    [
      `Clutch is adopted in ${root} (Clutch ${release}). Nothing is committed.`,
      `Wrote: ${written.join(', ')}.`,
      `${waived} core gaps have the placeholder waiver "Decide during adoption." Replace each one with a reason and an issue.`,
      'Next: make a branch, review the files, run clutch doctor --check, then commit and open a PR.',
    ].join('\n'),
  );
  return 0;
}

/** `clutch init`: adopts Clutch in a repository. */
export function initCommand(args: string[], cwd: string, checkout?: string): Promise<number> {
  return commandResult(
    async () => await run(args, cwd, checkout ?? (await ClutchCheckout.clutchCheckout())),
    false,
  );
}
