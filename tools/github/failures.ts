import * as LocalCi from '@tools/github/local-ci';
import type { Run } from '@tools/github/stack';
import type { Check } from '@tools/github/status';
import { Option } from 'effect';

const ansi = new RegExp(String.raw`${String.fromCodePoint(27)}\[[0-9;]*[A-Za-z]`, 'gu');

/**
 * A line of an `act` log without its ANSI codes, the `[Workflow/job]` prefix,
 * and the `|` that marks a step's output or the `❓` that marks a command.
 */
const clean = (line: string) =>
  line
    .replaceAll(ansi, '')
    .replace(/^\[[^\]]*\] ?/u, '')
    .replace(/^\s*(?:\| ?|❓\s+)/u, '')
    .trimEnd();

export type Task = {
  name: string;
  output: string;
  /** An observed check: it would block, but validate still passes. */
  observed: boolean;
};

export type Failure = {
  check: string;
  /** Where the log is on the machine that runs local CI. */
  log: string;
  step?: string;
  /** The Nx tasks that failed, each with its own output. */
  tasks: Task[];
  tail: string;
};

/** The step name in act's `❌  Failure - Main <step> [time]` line. */
const failedStep = /^\s*❌\s+Failure - (?:Main |Pre |Post )?(.+?)(?: \[[^\]]*\])?$/u;

/**
 * The failed Nx tasks of a log, in order and each once. Validate runs several
 * Nx runs, and each lists its failures under `Failed tasks:`. A task's own
 * output can print such a list too, such as a test of Nx, so a listed task
 * counts only when the log also has its `::group::❌ > nx run <task>` output.
 * A log with no such group, which Nx writes outside CI, keeps every list.
 */
function failedTasks(rows: string[]) {
  const grouped = rows.flatMap((row) => /^::group::❌ > nx run (\S+)$/u.exec(row)?.[1] ?? []);
  const listed: string[] = [];
  let listing = false;
  for (const row of rows) {
    const task = /^- (\S+)$/u.exec(row)?.[1];
    if (row === 'Failed tasks:') {
      listing = true;
    } else if (listing && task) {
      listed.push(task);
    } else if (row !== '') {
      listing = false;
    }
  }
  const named = grouped.length > 0 ? listed.filter((task) => grouped.includes(task)) : listed;
  return [...new Set([...named, ...grouped])];
}

/**
 * The failed step and the failed Nx tasks in a local CI job log, which `act`
 * writes. Nx groups a failed task's output as `::group::❌ > nx run <task>`,
 * so the task output comes from the log. Validate warns
 * `Observed check <target>` for an observed task that failed.
 */
export function readJobLog(log: string, lines = 40) {
  const rows = log.split('\n').map(clean);
  const tasks = failedTasks(rows).map((name): Task => {
    const target = name.slice(name.indexOf(':') + 1);
    const observed = rows.some((row) => row.includes(`title=Observed check ${target}::`));
    const open = rows.findIndex(
      (row) => row.startsWith('::group::') && row.endsWith(`> nx run ${name}`),
    );
    if (open === -1) {
      return { name, output: '', observed };
    }
    const close = rows.findIndex((row, index) => index > open && row === '::endgroup::');
    return {
      name,
      output: rows
        .slice(open + 1, close === -1 ? undefined : close)
        .join('\n')
        .trim(),
      observed,
    };
  });
  const failed = rows.findLastIndex((row) => failedStep.test(row));
  const end = failed === -1 ? rows.length : failed;
  const step =
    failed === -1
      ? undefined
      : failedStep.exec(Option.getOrThrow(Option.fromUndefinedOr(rows[failed])))?.[1];
  const stepAt = rows.findLastIndex((row, index) => index < end && row.startsWith('⭐ Run '));
  const tail = rows
    .slice(Math.max(stepAt + 1, end - lines), end)
    .filter((row) => !row.startsWith('::group::') && row !== '::endgroup::')
    .join('\n')
    .trim();
  return { ...(step === undefined ? {} : { step }), tasks, tail };
}

/** The job of a GitHub Actions check run, from its details link. */
const actionsJob = /^https:\/\/[^/]+\/[^/]+\/[^/]+\/actions\/runs\/\d+\/job\/(\d+)/u;

/** A color code as `gh run view --log-failed` prints it: `^[[2m`, with a caret and a bracket, not an escape. */
const shownAnsi = /\^\[\[[0-9;]*[A-Za-z]/gu;

/**
 * The failed steps of a GitHub Actions job, from `gh run view --log-failed`,
 * as the act log of local CI reads: each line is `<job>\t<step>\t<time> <text>`,
 * Actions writes a group as `##[group]`, and gh shows each color code as text.
 */
export function actionsLog(out: string) {
  const rows = out
    .split('\n')
    .filter(Boolean)
    .map((line) => line.split('\t'));
  const step = rows.at(-1)?.[1];
  const text = rows
    .map((row) => (row.slice(2).join('\t') || '').replace(/^\S+Z ?/u, '').replaceAll(shownAnsi, ''))
    .map((line) =>
      line.replace(/^##\[group\]/u, '::group::').replace(/^##\[endgroup\]/u, '::endgroup::'),
    )
    .join('\n');
  return { ...readJobLog(text), ...(step ? { step } : {}) };
}

/**
 * The failed checks of a PR, each with the end of its log. A local CI log is
 * on the machine that runs local CI. A GitHub Actions job, with `run`, is read
 * from GitHub with `gh run view --log-failed`.
 */
export async function failures(
  checks: Check[],
  where: { repo: string; sha: string; root?: string; run?: Run },
): Promise<Failure[]> {
  const found: Failure[] = [];
  for (const check of checks.filter((item) => item.state === 'fail')) {
    const log = LocalCi.logOf(where.root ?? LocalCi.logRoot(), where.repo, where.sha, check.name);
    const file = Bun.file(log);
    const job = actionsJob.exec(check.url)?.[1];
    if (await file.exists()) {
      found.push({ check: check.name, log, ...readJobLog(await file.text()) });
      continue;
    }
    const read =
      job && where.run
        ? await where.run(['gh', 'run', 'view', '--repo', where.repo, '--job', job, '--log-failed'])
        : undefined;
    found.push(
      read?.ok
        ? { check: check.name, log: check.url, ...actionsLog(read.out) }
        : {
            check: check.name,
            log,
            tasks: [],
            tail: job
              ? `GitHub has no failed-step log for ${check.url}: ${read?.err.trim() || 'gh did not run'}`
              : 'No local CI log on this machine. Read it on the machine that runs local CI.',
          },
    );
  }
  return found;
}

export function renderFailures(found: Failure[]) {
  if (found.length === 0) {
    return 'No check failed.';
  }
  return found
    .map((failure) => {
      const head = `== ${failure.check}${failure.step ? `, step: ${failure.step}` : ''}\n${failure.log}`;
      const tasks = failure.tasks.map(
        (task) =>
          `-- Nx task ${task.name} failed${task.observed ? ' (observed: it does not fail validate)' : ''}:\n${task.output || '(no output in the log)'}`,
      );
      return [head, ...tasks, `-- End of the log:\n${failure.tail}`].join('\n');
    })
    .join('\n\n');
}
