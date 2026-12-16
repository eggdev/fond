import { existsSync } from 'node:fs';
import { appendFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';

import * as Catalog from '@repo/journeys/types/catalog';
import * as AutoMergeRules from '@tools/github/auto-merge-rules';
import * as Branch from '@tools/github/branch';
import { parse, parseDocument } from 'yaml';

/**
 * Proves the path from a template copy to a product's first feature, end to
 * end, with no hand edit: in a scratch directory outside the repository, it
 * copies `git archive HEAD` as one root commit, pushes it to a local bare
 * origin named `example/shop`, runs the kickoff strip, removes the notes
 * example, generates a `catalog` feature, closes kickoff, checks that the
 * project owns its branch and ticket prefix and that its proof list holds, and
 * runs `bun install`, `validate` and `journey --all`. It exits non-zero on the first
 * failed step and names it, with the end of its output. It deletes the
 * scratch directory afterwards, unless `--keep`.
 *
 * It runs unattended, so a scheduled task can run it each week. Each step's
 * full output goes to `proof.log` in the scratch directory.
 */

export type Step = { name: string; run: () => Promise<void> };

const repoRoot = path.resolve(import.meta.dir, '..');

/**
 * The environment of each step: colors on, as validate expects, no inherited
 * check base, and mise trusting the scratch copy's mise.toml for this run only.
 */
function stepEnv(scratch: string) {
  const env: NodeJS.ProcessEnv = { ...process.env, MISE_TRUSTED_CONFIG_PATHS: scratch };
  delete env['NO_COLOR'];
  delete env['CHECK_BASE'];
  return env;
}

/** Runs `command` in `cwd`, appends its output to `log`, and throws with its tail when it fails. */
async function sh(log: string, cwd: string, command: string[], input?: Uint8Array) {
  const scratch = path.dirname(log);
  await appendFile(log, `\n$ ${command.join(' ')}\n`);
  const child = Bun.spawn(command, {
    cwd,
    env: stepEnv(scratch),
    stdin: input ?? 'ignore',
    stdout: 'pipe',
    stderr: 'pipe',
  });
  const [out, err, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  await appendFile(log, `${out}${err}`);
  if (code !== 0) {
    const tail = `${out}${err}`.trimEnd().split('\n').slice(-30).join('\n');
    throw new Error(`\`${command.join(' ')}\` exited ${code}:\n${tail}`);
  }
  return out;
}

/** The files that the formatter reads. */
const formatted = /\.(?:[cm]?[jt]sx?|json|jsonc|md|ya?ml|css)$/u;

/** Fills each empty section of a new issue, as kickoff does before it defers a slot to it. */
async function fillIssue(file: string) {
  const text = await readFile(file, 'utf-8');
  await writeFile(
    file,
    text.replaceAll(
      /^(## [^\n]+)\n(?=\n*(?:## |$))/gmu,
      '$1\n\nThe kickoff proof leaves this follow-up open.\n',
    ),
  );
}

/** The example shop needs a real screen decision. UX slots cannot be deferred to an issue. */
async function writeCatalogThesis(file: string) {
  const text = await readFile(file, 'utf-8');
  const decisions = [
    'A shop assistant can look up an item without losing their place.',
    'Keep search above the catalog. Show inventory descriptions in the detail sheet.',
    'Catalog (default) | Find an item | Name and description | Inspect the item | Hide details until opened | Restore the search and row on return.',
    'Show a match only for a listed item. Distinguish an empty catalog from an empty search.',
    'Use familiar item names and short instructions for shop staff.',
  ];
  const filled = text.replaceAll(/<!-- kickoff: .*? -->/gu, (slot) => decisions.shift() ?? slot);
  if (decisions.length > 0 || filled.includes('<!-- kickoff:')) {
    throw new Error('Update the example shop decisions to match the UX thesis.');
  }
  await writeFile(file, filled);
}

/** The decisions of kickoff's phase 1 in clutch.yaml: a deploy, and each core journey as n/a. */
async function recordDecisions(file: string) {
  const doc = parseDocument(await readFile(file, 'utf-8'));
  doc.set('deploy', { command: ['echo', 'deployed'], url: 'https://shop.example' });
  doc.set(
    'coreJourneys',
    Object.fromEntries(
      Catalog.coreJourneys.map((name) => [
        name,
        { status: 'n/a', reason: 'The kickoff proof ships one catalog screen and no accounts.' },
      ]),
    ),
  );
  await writeFile(file, doc.toString());
}

/**
 * Throws unless the stripped project at `shop` owns its identity: clutch.yaml
 * sets `tickets.prefix: SHOP` and `pr.branchPrefix: shop/shop-`, and the rule
 * that auto-merge and babysit share knows `shop/shop-1000-catalog` as an
 * agent's branch, and `clutch/cl-1000-catalog` as no agent's.
 */
async function checkIdentity(shop: string) {
  const config = parse(await readFile(path.join(shop, 'clutch.yaml'), 'utf-8')) as {
    tickets?: { prefix?: unknown };
    pr?: { branchPrefix?: unknown };
    capabilities?: { factory_as_code?: unknown };
  };
  const found = { tickets: config.tickets?.prefix, branch: config.pr?.branchPrefix };
  if (found.tickets !== 'SHOP' || found.branch !== 'shop/shop-') {
    throw new Error(
      `clutch.yaml has tickets.prefix ${String(found.tickets)} and pr.branchPrefix ${String(found.branch)}, not SHOP and shop/shop-.`,
    );
  }
  if (config.capabilities?.factory_as_code !== 'adopted') {
    throw new Error(
      `clutch.yaml has capabilities.factory_as_code=${JSON.stringify(config.capabilities?.factory_as_code)}, expected "adopted".`,
    );
  }
  const runner = parse(await readFile(path.join(shop, 'factory/runners/spark.yaml'), 'utf-8')) as {
    machine?: unknown;
    t3_environment?: unknown;
  };
  if (runner.machine !== 'local' || runner.t3_environment !== 'local') {
    throw new Error(
      `factory/runners/spark.yaml was not reset to a local starter runner: ${JSON.stringify(runner)}.`,
    );
  }
  await readFile(path.join(shop, 'factory/workflows/implement.machine.ts'), 'utf-8');
  if (existsSync(path.join(shop, 'factory/benchmarks'))) {
    throw new Error('factory/benchmarks/ was not removed by kickoff-strip.');
  }
  const manifest = await readFile(path.join(shop, 'LemmaScript-files.txt'), 'utf-8');
  if (!manifest.includes('factory/workflows/implement.machine.ts')) {
    throw new Error('LemmaScript-files.txt lost factory/workflows/implement.machine.ts.');
  }
  const prefix = await Branch.branchPrefix(shop);
  const author = { login: 'kickoff-proof', is_bot: false };
  for (const [headRefName, agent] of [
    ['shop/shop-1000-catalog', true],
    ['clutch/cl-1000-catalog', false],
  ] as const) {
    if (AutoMergeRules.isAgentPr({ headRefName, author }, prefix) !== agent) {
      throw new Error(
        `With the prefix ${prefix}, ${headRefName} ${agent ? 'is not' : 'is'} an agent's branch.`,
      );
    }
  }
}

/** The steps of the proof in `scratch`. */
function steps(scratch: string, log: string): Step[] {
  const shop = path.join(scratch, 'shop');
  const origin = path.join(scratch, 'example', 'shop.git');
  const bun = process.execPath;
  const git = (...args: string[]) =>
    sh(log, shop, [
      'git',
      '-c',
      'user.name=Kickoff Proof',
      '-c',
      'user.email=kickoff-proof@example.com',
      '-c',
      'commit.gpgsign=false',
      '-c',
      'core.hooksPath=/dev/null',
      ...args,
    ]);
  const run = (...command: string[]) => sh(log, shop, command);
  const exec = async (...command: string[]) => {
    await sh(log, shop, command);
  };
  /** Commits every change. Like the pre-commit hook, it formats the staged files first. */
  const commitAll = async (message: string, format = true) => {
    await git('add', '--all');
    if (format) {
      const listed = await git('diff', '--cached', '--name-only', '--diff-filter=d');
      const staged = listed.split('\n').filter((file) => formatted.test(file));
      if (staged.length > 0) {
        await run(bun, 'x', 'oxfmt', '--no-error-on-unmatched-pattern', ...staged);
        await git('add', '--all');
      }
    }
    await git('commit', '--quiet', '--no-verify', '--message', message);
  };
  return [
    {
      name: 'copy HEAD as one root commit',
      run: async () => {
        await mkdir(shop, { recursive: true });
        const archive = Bun.spawnSync(['git', '-C', repoRoot, 'archive', '--format=tar', 'HEAD']);
        if (archive.exitCode !== 0) {
          throw new Error(`git archive failed: ${archive.stderr.toString()}`);
        }
        await sh(log, shop, ['tar', '-x', '-f', '-'], archive.stdout);
        await git('init', '--quiet', '--initial-branch=main');
        await commitAll('Initial commit', false);
      },
    },
    {
      name: 'push to the fake origin example/shop',
      run: async () => {
        await mkdir(path.dirname(origin), { recursive: true });
        await sh(log, scratch, [
          'git',
          'init',
          '--quiet',
          '--bare',
          '--initial-branch=main',
          origin,
        ]);
        await git('remote', 'add', 'origin', origin);
        await git('push', '--quiet', '--no-verify', '--set-upstream', 'origin', 'main');
        await git('remote', 'set-head', 'origin', 'main');
        await git('switch', '--quiet', '--create', 'kickoff');
      },
    },
    { name: 'bun install', run: () => exec(bun, 'install') },
    {
      name: 'kickoff strip',
      run: async () => {
        await run(bun, 'tools/kickoff-strip.ts');
        await run(bun, 'install');
        await commitAll('chore: strip Clutch records');
      },
    },
    {
      name: 'remove the notes example',
      run: () => exec(bun, 'tools/kickoff-remove-example.ts'),
    },
    {
      name: 'generate the catalog feature',
      run: async () => {
        await run(bun, 'x', 'nx', 'g', '@tools/generators:feature', 'catalog', '--no-interactive');
        await run(bun, 'x', 'nx', 'sync');
        await run(bun, 'tools/check-contract.ts', '--write');
      },
    },
    {
      name: 'close kickoff',
      run: async () => {
        const filed = await run(
          bun,
          'tools/clutch.ts',
          'issues',
          'new',
          '--phase',
          'P1',
          '--title',
          'Kickoff follow-ups',
        );
        const id = /\b(CL-\d{3,})\b/u.exec(filed)?.[1];
        if (!id) {
          throw new Error(`clutch issues new named no issue id:\n${filed}`);
        }
        await writeCatalogThesis(path.join(shop, 'docs/design/ux.md'));
        await fillIssue(path.join(shop, `.clutch/issues/${id}.md`));
        await run(bun, 'tools/check-kickoff-slots.ts', '--defer', id);
        await rm(path.join(shop, 'KICKOFF.md'));
        const agents = path.join(shop, 'AGENTS.md');
        const text = await readFile(agents, 'utf-8');
        await writeFile(
          agents,
          text
            .split('\n')
            .filter((line) => !line.includes('KICKOFF.md'))
            .join('\n'),
        );
        await recordDecisions(path.join(shop, 'clutch.yaml'));
        const { name } = JSON.parse(await readFile(path.join(shop, 'package.json'), 'utf-8')) as {
          name: string;
        };
        await writeFile(
          path.join(shop, '.changeset/catalog.md'),
          `---\n'${name}': minor\n---\n\nOpen the catalog.\n`,
        );
        await commitAll('feat(catalog): open the catalog');
      },
    },
    {
      name: 'the project owns its prefixes, and its proof list holds',
      run: async () => {
        await checkIdentity(shop);
        await exec(bun, 'tools/check-proofs.ts', '--manifest-only');
      },
    },
    { name: 'bun install after kickoff', run: () => exec(bun, 'install') },
    { name: 'validate', run: () => exec(bun, 'run', 'validate') },
    { name: 'journey --all', run: () => exec(bun, 'run', 'journey', '--all') },
  ];
}

/** Runs the proof. Returns the exit code. */
export async function proof(options: {
  keep: boolean;
  log: (line: string) => void;
  /** The steps to run. Tests pass their own. */
  steps?: (scratch: string, log: string) => Step[];
}) {
  const scratch = await mkdtemp(path.join(tmpdir(), 'kickoff-proof-'));
  const log = path.join(scratch, 'proof.log');
  const started = Date.now();
  let failed: string | null = null;
  try {
    for (const step of (options.steps ?? steps)(scratch, log)) {
      const at = Date.now();
      try {
        await step.run();
      } catch (error) {
        failed = step.name;
        options.log(`FAIL ${step.name}`);
        options.log(error instanceof Error ? error.message : String(error));
        break;
      }
      options.log(`ok   ${step.name} (${Math.round((Date.now() - at) / 1000)}s)`);
    }
  } finally {
    if (options.keep) {
      options.log(`Kept the scratch directory: ${scratch}`);
    } else {
      await rm(scratch, { recursive: true, force: true });
    }
  }
  const seconds = Math.round((Date.now() - started) / 1000);
  options.log(
    failed
      ? `Kickoff proof failed at "${failed}" after ${seconds}s.`
      : `Kickoff proof passed in ${seconds}s.`,
  );
  return failed ? 1 : 0;
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { keep: { type: 'boolean', default: false } } });
  process.exitCode = await proof({ keep: values.keep, log: console.log });
}
