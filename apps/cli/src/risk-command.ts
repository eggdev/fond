import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';

import * as Catalog from '@repo/journeys/types/catalog';
import { parse } from 'yaml';

import { commandResult } from '@/command-result';
import * as Format from '@/format';
import * as Git from '@/git';
import * as Tiers from '@/risk/tiers';
import type { RiskConfig } from '@/risk/tiers';

const riskFile = '.clutch/risk.yaml';

/** The remote default branch, such as `origin/main`, or `main` when the clone has no remote HEAD. */
async function defaultBase(root: string) {
  const remote = await Git.git(root, 'rev-parse', '--abbrev-ref', 'origin/HEAD');
  return remote.ok ? remote.out : 'main';
}

/** Reads `.clutch/risk.yaml` and adds the patterns of each rule's guardrail list to its paths. */
async function loadRiskConfig(root: string): Promise<RiskConfig> {
  const text = await readFile(path.join(root, riskFile), 'utf-8').catch((error: unknown) => {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new Error(`${riskFile} is missing. Copy it from the Clutch template.`);
    }
    throw error;
  });
  const { config, errors } = Tiers.validateRiskConfig(parse(text));
  if (!config) {
    throw new Error(
      errors.map((error) => `${riskFile}: ${error.path}: ${error.message}`).join('\n'),
    );
  }
  for (const rule of config.rules) {
    if (rule.guardrails) {
      const list = JSON.parse(await readFile(path.join(root, rule.guardrails), 'utf-8')) as {
        patterns?: unknown;
      };
      if (!globalThis.Array.isArray(list.patterns)) {
        throw new TypeError(`${rule.guardrails} has no patterns list.`);
      }
      rule.paths = [...(list.patterns as string[]), ...rule.paths];
    }
  }
  return config;
}

/**
 * The files that differ between the merge base of `base` and `head`, and
 * `head`. A rename counts as a deletion and an addition, so both paths count.
 */
async function changedFiles(root: string, base: string, head: string) {
  const out = await Git.gitOrThrow(
    root,
    'diff',
    '--name-only',
    '--no-renames',
    `${base}...${head}`,
  );
  return out ? out.split('\n') : [];
}

/**
 * The added and removed lines of each file that a `lines` rule reads, without
 * `+` or `-`. A removed line of clutch.yaml in `dropped` is left out once.
 */
async function changedLines(
  root: string,
  config: RiskConfig,
  files: string[],
  range: string,
  dropped: string[],
) {
  const changed = new Map<string, string[]>();
  for (const file of files.filter((candidate) => Tiers.needsLines(config, candidate))) {
    const diff = await Git.gitOrThrow(
      root,
      'diff',
      '-U0',
      '--no-color',
      '--no-renames',
      range,
      '--',
      file,
    );
    const left = file === 'clutch.yaml' ? [...dropped] : [];
    changed.set(
      file,
      diff
        .split('\n')
        .filter((line) => /^[+-]/u.test(line) && !/^(?:\+\+\+|---) /u.test(line))
        .filter((line) => {
          const at = line.startsWith('-') ? left.indexOf(line.slice(1)) : -1;
          if (at !== -1) {
            left.splice(at, 1);
          }
          return at === -1;
        })
        .map((line) => line.slice(1)),
    );
  }
  return changed;
}

/** What the kickoff strip removes from the template's starter: `StarterRemovals` in tools/kickoff-removals.ts. */
type StarterRemovals = { paths: string[]; configLines: string[] };

/** The functions of tools/kickoff-removals.ts that `clutch risk` reads. */
type StripRule = {
  starterRemovals: (
    run: (args: string[]) => Promise<string | null>,
    base: string,
  ) => Promise<StarterRemovals | null>;
  strippedPath: (removals: StarterRemovals, file: string) => boolean;
};

/**
 * The strip's rule, from the clone that this CLI runs from. A template copy
 * runs the CLI from its source, beside the strip. The release binary has no
 * strip, so it exempts nothing and every change keeps its tier.
 */
async function stripRule(): Promise<StripRule | null> {
  const file = path.join(Format.cliRoot, 'tools/kickoff-removals.ts');
  return (await Bun.file(file).exists()) ? ((await import(file)) as StripRule) : null;
}

/**
 * The files that the change deletes and the kickoff strip removes, when `base`
 * is the template's starter: kickoff's first pull request carries the strip.
 * See `starterRemovals` in tools/kickoff-removals.ts.
 */
async function strippedFiles(
  root: string,
  rule: StripRule | null,
  removals: StarterRemovals | null,
  range: string,
) {
  if (!rule || !removals) {
    return new Set<string>();
  }
  const out = await Git.gitOrThrow(
    root,
    'diff',
    '--name-only',
    '--no-renames',
    '--diff-filter=D',
    range,
  );
  return new Set(out.split('\n').filter((file) => file && rule.strippedPath(removals, file)));
}

async function run(args: string[], cwd: string): Promise<number> {
  const { values } = parseArgs({
    args,
    options: {
      base: { type: 'string' },
      head: { type: 'string', default: 'HEAD' },
      json: { type: 'boolean' },
    },
  });
  const root = await Git.repositoryRoot(cwd);
  const loaded = await loadRiskConfig(root);
  const config = {
    ...loaded,
    rules: Tiers.heldRules(
      loaded.rules,
      Catalog.journeysPresent(
        [...new Bun.Glob('features/*/journeys/*').scanSync(root)].map((journeyFile) => ({
          file: journeyFile,
          source: readFileSync(path.join(root, journeyFile), 'utf-8'),
        })),
      ),
    ),
  };
  const base = values.base ?? (await defaultBase(root));
  const paths = await changedFiles(root, base, values.head);
  const range = `${base}...${values.head}`;
  const rule = await stripRule();
  const removals = rule
    ? await rule.starterRemovals(async (gitArgs) => {
        const result = await Git.git(root, ...gitArgs);
        return result.ok ? result.out : null;
      }, base)
    : null;
  const stripped = await strippedFiles(root, rule, removals, range);
  const lines = await changedLines(root, config, paths, range, removals?.configLines ?? []);
  const files = Tiers.classify(config, paths, lines).map((file) =>
    stripped.has(file.path)
      ? { path: file.path, tier: 'low' as const, pattern: 'kickoff strip' }
      : file,
  );
  const tier = Tiers.changeTier(files);
  if (values.json) {
    console.log(JSON.stringify({ schemaVersion: 1, tier, base, head: values.head, files }));
    return 0;
  }
  console.log(`risk/${tier}`);
  for (const file of files.filter((candidate) => candidate.tier === tier)) {
    console.log(`  ${file.path}  (${file.pattern ?? 'unmatched'})`);
  }
  return 0;
}

/** `clutch risk`: the risk tier of the change from `--base` to `--head`, by the paths it touches. */
export function riskCommand(args: string[], cwd: string): Promise<number> {
  return commandResult(() => run(args, cwd), args.includes('--json'));
}
