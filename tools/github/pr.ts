import path from 'node:path';
import { parseArgs } from 'node:util';

import { babysit } from '@tools/github/babysit-session';
import * as Branch from '@tools/github/branch';
import * as GithubCommand from '@tools/github/command';
import * as Failures from '@tools/github/failures';
import * as Github from '@tools/github/github';
import type { Clock } from '@tools/github/github';
import * as Land from '@tools/github/land';
import { merge } from '@tools/github/merge';
import type { AfterMerge } from '@tools/github/merge';
import * as NeedsOwner from '@tools/github/needs-owner';
import { open } from '@tools/github/open-pr';
import type { Write } from '@tools/github/open-pr';
import { prDoctor } from '@tools/github/pr-doctor';
import * as PrWait from '@tools/github/pr-wait';
import * as RevertPr from '@tools/github/revert-pr';
import * as Screens from '@tools/github/screens';
import * as ScreensCapture from '@tools/github/screens-capture';
import type { Camera } from '@tools/github/screens-capture';
import type { Run } from '@tools/github/stack';
import * as Status from '@tools/github/status';
import type { PrStatus } from '@tools/github/status';
import * as VerificationRecord from '@tools/github/verification-record';
import * as Publish from '@tools/release/publish';
import { Option } from 'effect';

/**
 * The pull request commands that every project uses. They open each PR ready
 * for review, keep stacked PRs in one linear chain of bases, and merge a stack
 * from the bottom up. `land` merges a task branch straight into the default
 * branch under Sprig. See .agents/skills/deliver/references/pull-requests.md.
 */
export const usage = [
  'Usage: bun run pr doctor',
  '       bun run pr open --title TEXT --body-file FILE [--base BRANCH] [--force] [--unverified REASON]',
  '       bun run pr body <number> <file> [--unverified REASON]',
  '       bun run pr shots <number>',
  '       bun run pr status <number> [--json]',
  '       bun run pr wait <number> [--timeout 30m] [--json]',
  '       bun run pr failures <number>',
  '       bun run pr babysit <number> [--answers FILE [--pushed SHA] [--sync merge] | --stuck TEXT]',
  '       bun run pr sync <number | branch | issue or ticket id>',
  '       bun run pr ready <CL-id> <number>',
  '       bun run pr merge <number> [--owner] [--timeout 30m]',
  '       bun run pr land [--issue CL-123] [--dry-run]',
  '       bun run pr revert <number>',
  '       bun run pr ask --title TEXT --body-file FILE',
].join('\n');

const root = path.resolve(import.meta.dir, '../..');

/**
 * The release of the default branch and the deploy of its tip, from the
 * checkout at `dir`, which predates the merge: the deploy reads `deploy:` from
 * the tip. It loads only when a merge reaches it.
 */
const shipFrom = (dir: string): AfterMerge => ({
  release: () => Publish.release({ root: dir }),
  deploy: async (sha) => {
    const { deploy, spawnRun } = await import('@tools/deploy');
    return deploy(dir, spawnRun, sha, console.log);
  },
});

/** No release and no deploy, so a test that merges never publishes. Such a test passes its own steps. */
const noShip: AfterMerge = {
  release: () => Promise.reject(new Error('this run of pr merge has no release step')),
  deploy: () => Promise.reject(new Error('this run of pr merge has no deploy step')),
};

async function writeInRepo(file: string, text: string) {
  await Bun.write(path.join(root, file), text);
}

/** A required position after command arity validation. */
function argument(commandArgs: string[], index: number) {
  return Option.getOrThrow(Option.fromUndefinedOr(commandArgs[index]));
}

/** Runs `bun run pr <command>`. Returns the exit code. */
export async function runPr(
  args: string[],
  run: Run,
  write: Write = writeInRepo,
  clock: Clock = Github.realClock,
  after: AfterMerge = noShip,
  camera: Camera = Screens.noCamera,
): Promise<number> {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      title: { type: 'string' },
      'body-file': { type: 'string' },
      force: { type: 'boolean' },
      base: { type: 'string' },
      json: { type: 'boolean' },
      timeout: { type: 'string' },
      help: { type: 'boolean' },
      owner: { type: 'boolean' },
      answers: { type: 'string' },
      pushed: { type: 'string' },
      sync: { type: 'string' },
      stuck: { type: 'string' },
      unverified: { type: 'string' },
      issue: { type: 'string' },
      'dry-run': { type: 'boolean' },
    },
  });
  if (values.help) {
    console.log(usage);
    return 0;
  }
  const timeout = (fallback: string) => Github.duration(values.timeout ?? fallback);
  const waits = (fallback: string) => ({ timeout: timeout(fallback), interval: 15_000 });
  const print = (status: object) =>
    console.log(values.json ? JSON.stringify(status) : Status.renderStatus(status as PrStatus));
  /** Each command, with the count of arguments it takes. */
  const commands: Record<string, [number, (rest: string[]) => Promise<number>]> = {
    doctor: [0, () => prDoctor(run, root)],
    open: [0, () => open(run, root, values, { write, camera, usage })],
    body: [
      2,
      async (commandArgs) => {
        const number = argument(commandArgs, 0);
        const file = argument(commandArgs, 1);
        await VerificationRecord.recordBody(run, root, {
          number,
          bodyFile: file,
          ...(values.unverified === undefined ? {} : { reason: values.unverified }),
        });
        await Screens.keepScreens(run, number, path.resolve(root, file));
        await Github.setBody(run, number, file);
        return 0;
      },
    ],
    shots: [1, (commandArgs) => Screens.shots(run, root, argument(commandArgs, 0), camera)],
    status: [
      1,
      async (commandArgs) => {
        const number = argument(commandArgs, 0);
        print(await Status.prStatus(run, number));
        return 0;
      },
    ],
    wait: [
      1,
      async (commandArgs) => {
        const number = argument(commandArgs, 0);
        const [branch, sha] = await Promise.all([
          run(['git', 'branch', '--show-current']),
          run(['git', 'rev-parse', 'HEAD']),
        ]);
        const local =
          branch.out.trim() && sha.out.trim()
            ? { branch: branch.out.trim(), sha: sha.out.trim() }
            : undefined;
        const options = { timeout: timeout('30m'), ...(local === undefined ? {} : { local }) };
        const { status, code } = await PrWait.waitForChecks(run, number, clock, options);
        print({ ...status, timedOut: code === 2 });
        if (code === 2) {
          console.log('Timed out with checks still pending.');
        }
        return code;
      },
    ],
    failures: [
      1,
      async (commandArgs) => {
        const number = argument(commandArgs, 0);
        const status = await Status.prStatus(run, number);
        const repo = await Github.must(run, [
          'gh',
          'repo',
          'view',
          '--json',
          'nameWithOwner',
          '--jq',
          '.nameWithOwner',
        ]);
        console.log(
          Failures.renderFailures(
            await Failures.failures(status.checks, { repo, sha: status.head, run }),
          ),
        );
        return 0;
      },
    ],
    babysit: [
      1,
      (commandArgs) =>
        babysit(run, argument(commandArgs, 0), {
          ...values,
          now: new Date(clock.now()).toISOString(),
        }),
    ],
    sync: [
      1,
      (commandArgs) =>
        Branch.sync(run, root, argument(commandArgs, 0), (options) =>
          open(run, root, options, { write, camera, usage }),
        ),
    ],
    ready: [
      2,
      (commandArgs) => Branch.ready(run, root, argument(commandArgs, 0), argument(commandArgs, 1)),
    ],
    merge: [
      1,
      (commandArgs) =>
        merge(run, argument(commandArgs, 0), clock, waits('30m'), {
          owner: values.owner === true,
          after,
        }),
    ],
    land: [
      0,
      () =>
        Land.land(run, {
          dryRun: values['dry-run'] === true,
          ...(values.issue === undefined ? {} : { issue: values.issue }),
        }),
    ],
    revert: [1, (commandArgs) => RevertPr.revert(run, argument(commandArgs, 0))],
    ask: [0, () => NeedsOwner.ask(run, values.title, values['body-file'])],
  };
  const [command = '', ...rest] = positionals;
  const entry = Object.hasOwn(commands, command) ? commands[command] : undefined;
  if (!entry || entry[0] !== rest.length) {
    throw new Error(usage);
  }
  return await entry[1](rest);
}

if (import.meta.main) {
  try {
    process.exit(
      await runPr(
        process.argv.slice(2),
        GithubCommand.runCommand,
        writeInRepo,
        Github.realClock,
        shipFrom(root),
        ScreensCapture.journeyCamera,
      ),
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
