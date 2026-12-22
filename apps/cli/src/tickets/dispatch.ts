import { existsSync } from 'node:fs';
import { appendFile, mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';

import * as Change from '@/tickets/change';
import * as Finish from '@/tickets/finish';
import type { PhaseEntry, PhaseFile } from '@/tickets/phases';
import type { Phase, TicketStore } from '@/tickets/store';
import * as BranchPrefix from '@/worktree/branch-prefix';

/** What the driver needs: the store, the phase file and where the project is. */
export type Driver = {
  store: TicketStore;
  file: PhaseFile;
  actor: string;
  /** The name of the project in the path of the log. */
  project: string;
  /** The prefix of a ticket's branch, such as `shop/shop-`, from `branchPrefixOf`. */
  branchPrefix?: string;
  /** The main checkout of the project, which T3 Code knows as the project. */
  projectDir: string;
  /** The folder that the command runs in. Dispatch never removes the worktree that holds it. */
  cwd: string;
};

type LogLine = {
  kind: 'start' | 'skip' | 'fail' | 'remove' | 'keep';
  ticket: string;
  phase: string;
  thread?: string;
  reason?: string;
  error?: string;
};

/** `$XDG_STATE_HOME/clutch/<project>/dispatch.jsonl`, by default under `~/.local/state`. */
function logFile(project: string) {
  const state = process.env['XDG_STATE_HOME'] || path.join(homedir(), '.local', 'state');
  return path.join(state, 'clutch', project, 'dispatch.jsonl');
}

async function log(driver: Driver, line: LogLine) {
  const file = logFile(driver.project);
  await mkdir(path.dirname(file), { recursive: true });
  await appendFile(file, `${JSON.stringify({ time: new Date().toISOString(), ...line })}\n`);
  return line;
}

/** Runs the `t3` on the PATH. Throws its error output when it exits with an error. */
async function t3(...args: string[]) {
  const proc = Bun.spawn(['t3', ...args], { stdout: 'pipe', stderr: 'pipe' });
  const [out, err, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  if (code !== 0) {
    throw new Error(`t3 ${args[0]} ${args[1]} exited ${code}: ${(err || out).trim()}`);
  }
  return out;
}

// T3 writes warnings to stdout even in JSON mode.
const jsonFlags = ['--json', '--log-level', 'error'];

const slug = (title: string) =>
  title
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/gu, '-')
    .slice(0, 40)
    .replaceAll(/^-+|-+$/gu, '');

/**
 * The prompt, the skills to use, and how to read the ticket and end the phase.
 * `command` is how an agent runs Clutch in the project.
 */
function promptOf(
  file: PhaseFile,
  id: string,
  phase: string,
  {
    prompt,
    skills = [],
    workflow,
    thread,
  }: { prompt?: string; skills?: string[]; workflow?: string; thread?: PhaseEntry['thread'] },
  projectDir: string,
) {
  const clutch = file.command ?? 'clutch';
  const hasWorkflow = Boolean(
    workflow && existsSync(path.join(projectDir, 'factory', 'workflows', `${workflow}.machine.ts`)),
  );
  const where = thread === 'work' ? ' in this worktree' : '';
  return [
    hasWorkflow
      ? `Run the verified workflow \`${clutch} workflow run ${workflow} --ticket ${id}\`${where} to drive this phase.`
      : '',
    prompt,
    skills.length > 0 ? `Use these skills: ${skills.join(', ')}.` : '',
    `Read the ticket with \`${clutch} tickets show ${id}\`. When the phase is done, run \`${clutch} tickets phase ${id} ${phase} done\`.`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

const entryOf = (file: PhaseFile, phase: string) => file.phases.find((entry) => entry.id === phase);

/** The phases that run now, and how many of them count against each limit. */
function running(driver: Driver) {
  const rows = driver.store.db
    .query<{ phase: string }, []>("SELECT phase FROM phases WHERE status = 'in_progress'")
    .all()
    .map((row) => entryOf(driver.file, row.phase));
  return {
    threads: rows.filter((entry) => entry?.thread === 'work').length,
    device: rows.filter((entry) => entry?.needs?.includes('device')).length,
  };
}

/** The limit that a start of `entry` would pass, or null when it fits. */
function limitPassed(driver: Driver, entry: PhaseEntry) {
  const now = running(driver);
  if (entry.thread === 'work' && now.threads >= driver.file.limits.threads) {
    return `limits.threads is ${driver.file.limits.threads}`;
  }
  if (entry.needs?.includes('device') && now.device >= driver.file.limits.device) {
    return `limits.device is ${driver.file.limits.device}`;
  }
  return null;
}

/** The work thread of a ticket: the thread that an earlier work phase saved. */
function workThread(driver: Driver, id: string) {
  return driver.store
    .phases(id)
    .find((row) => row.thread && entryOf(driver.file, row.phase)?.thread === 'work')?.thread;
}

/**
 * Asks T3 Code for the worktree of `thread` and links it to the ticket. Right
 * after a start the path can still be empty, so `done` asks again. Returns the
 * path, or null when the thread has none yet.
 */
async function linkWorktree(driver: Driver, id: string, thread: string) {
  const shown = JSON.parse(await t3('thread', 'show', ...jsonFlags, thread)) as {
    thread: { worktreePath: string | null };
  };
  const value = shown.thread.worktreePath || null;
  if (value) {
    Change.linkTicket(driver.store, driver.actor, id, { kind: 'worktree', value });
  }
  return value;
}

/** A successful start can still return unreadable output. Retrying could start a second thread. */
function startedThreadId(output: string) {
  try {
    const result = JSON.parse(output) as { threadId?: unknown } | null;
    return typeof result?.threadId === 'string' ? result.threadId.trim() || null : null;
  } catch {
    return null;
  }
}

/** Starts a claimed phase or sends its prompt to the existing work thread. */
async function startThread(driver: Driver, row: { id: string; phase: string; title: string }) {
  const entry = entryOf(driver.file, row.phase) as PhaseEntry;
  const prompt = promptOf(driver.file, row.id, row.phase, entry, driver.projectDir);
  const existing = entry.thread === 'work' ? workThread(driver, row.id) : null;
  if (existing) {
    await t3('thread', 'send', existing, prompt);
    return { thread: existing, branch: null };
  }
  const model = entry.thread === 'work' ? driver.file.work_thread : entry;
  const branch = BranchPrefix.idBranch(
    driver.branchPrefix ?? BranchPrefix.defaultBranchPrefix,
    row.id,
    slug(row.title),
  );
  const out = await t3(
    'thread',
    'start',
    ...jsonFlags,
    '--title',
    `${row.id} ${row.phase}: ${row.title}`,
    ...(model.provider && model.model
      ? ['--provider', model.provider, '--model', model.model]
      : []),
    ...(entry.thread === 'work' ? ['--worktree', 'origin/main', '--branch', branch] : []),
    driver.projectDir,
    prompt,
  );
  return { thread: startedThreadId(out), branch: entry.thread === 'work' ? branch : null };
}

/** The agent may have advanced the phase before the start command returns. */
function recordStart(
  { store, actor }: Driver,
  claim: Phase,
  result: Awaited<ReturnType<typeof startThread>> | { error: string },
): LogLine {
  const { id, phase } = claim;
  const at = { ticket: id, phase };
  const current = store.phases(id).find((row) => row.phase === phase);
  if (
    current?.status !== 'in_progress' ||
    current.claimedBy !== actor ||
    current.startedAt !== claim.startedAt ||
    current.thread !== null
  ) {
    return { kind: 'skip', ...at, reason: 'The claim changed during launch.' };
  }
  if ('error' in result) {
    Change.setPhase(store, actor, id, {
      phase,
      status: 'ready',
      reason: `The thread did not start: ${result.error}`,
    });
    return { kind: 'fail', ...at, error: result.error };
  }
  const { thread, branch } = result;
  if (!thread) {
    const reason = 'T3 reported success without a readable threadId. Check T3 before retrying.';
    // A running agent can still finish this phase. Later work must reuse its thread.
    if (branch && !store.ticket(id).hold) {
      Change.holdTicket(
        store,
        actor,
        id,
        `${reason} Locate the work thread for ${branch} before release.`,
      );
    }
    Change.setPhase(store, actor, id, { phase, status: 'blocked', reason });
    return { kind: 'fail', ...at, error: reason };
  }
  Change.setThread(store, actor, id, { phase, thread });
  if (branch) {
    Change.linkTicket(store, actor, id, { kind: 'branch', value: branch });
  }
  return { kind: 'start', ...at, thread };
}

/** The worktree of a ticket: its link, or else the worktree that its work thread reports now. */
async function worktreeOf(driver: Driver, id: string) {
  const linked = driver.store.ticket(id).links.findLast((link) => link.kind === 'worktree');
  if (linked) {
    return linked.value;
  }
  const thread = workThread(driver, id);
  // With no T3 Code to ask, the check runs in the current folder.
  return thread ? await linkWorktree(driver, id, thread).catch(() => null) : null;
}

/**
 * Removes the worktree of each finished ticket (see `removeFinished`). Then
 * starts the thread of each ready phase that fits the limits. The claim makes
 * the start safe from several processes at once: a phase that another process
 * claimed first is left to it. A ready phase with no entry in the phase file
 * stays ready. Retry failed commands, but block a successful start with no
 * usable thread id so another dispatch cannot duplicate the work.
 */
export async function dispatch(driver: Driver) {
  const lines: LogLine[] = [];
  for (const line of await Finish.removeFinished(driver)) {
    lines.push(await log(driver, line));
  }
  for (const row of Change.readyPhases(driver.store)) {
    const at = { ticket: row.id, phase: row.phase };
    const entry = entryOf(driver.file, row.phase);
    if (!entry) {
      lines.push(
        await log(driver, { kind: 'skip', ...at, reason: 'The phase file has no entry.' }),
      );
      continue;
    }
    // The limit check and the claim are one transaction, so two processes cannot both pass a limit.
    let claim: string | Phase;
    try {
      claim = driver.store.db
        .transaction(() => {
          const passed = limitPassed(driver, entry);
          if (passed) {
            return passed;
          }
          Change.claimPhase(driver.store, driver.actor, row.id, row.phase, null);
          return driver.store.phase(row.id, row.phase);
        })
        .immediate();
    } catch {
      // Another process claimed the phase first, so it starts the thread.
      continue;
    }
    if (typeof claim === 'string') {
      lines.push(await log(driver, { kind: 'skip', ...at, reason: `${claim}.` }));
      continue;
    }
    const result = await startThread(driver, row).catch((error: unknown) => ({
      error: error instanceof Error ? error.message : String(error),
    }));
    const line = driver.store.db.transaction(() => recordStart(driver, claim, result)).immediate();
    lines.push(await log(driver, line));
    if (line.kind === 'start' && 'branch' in result && result.branch && result.thread) {
      // Worktree setup can lag behind launch. The phase check asks again when needed.
      await linkWorktree(driver, row.id, result.thread).catch(() => null);
    }
  }
  return lines;
}

/** Sends the prompt of `status` to the thread of the phase, when the phase file has one. */
export async function sendStatusPrompt(driver: Driver, id: string, phase: string, status: string) {
  const prompt = entryOf(driver.file, phase)?.statuses?.[status as 'blocked'];
  const { thread } = driver.store.phase(id, phase);
  if (!prompt?.prompt || !thread) {
    return null;
  }
  try {
    await t3('thread', 'send', thread, promptOf(driver.file, id, phase, prompt, driver.projectDir));
    return await log(driver, { kind: 'start', ticket: id, phase, thread, reason: status });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return await log(driver, { kind: 'fail', ticket: id, phase, thread, error: message });
  }
}

/**
 * Refuses `done` on a phase whose entry says `advance: owner` with no approval
 * by the owner, or whose `check` fails in the worktree of the ticket. Returns
 * the reason to record: the owner's words, for an approval.
 */
export async function checkDone(
  driver: Driver,
  done: { id: string; phase: string; cwd: string; approvedBy?: string; quote?: string },
) {
  const entry = entryOf(driver.file, done.phase);
  if (entry?.advance === 'owner' && (done.approvedBy !== 'owner' || !done.quote)) {
    throw new Error(
      `${done.id} ${done.phase} needs the owner: pass --approved-by owner --quote <the owner's words>.`,
    );
  }
  if (entry?.check) {
    const worktree = await worktreeOf(driver, done.id);
    // The check reads the ticket id from CLUTCH_TICKET, such as `clutch tickets merged "$CLUTCH_TICKET"`.
    const proc = Bun.spawn(['sh', '-c', entry.check], {
      cwd: worktree ?? done.cwd,
      env: { ...process.env, CLUTCH_TICKET: done.id },
      stdout: 'pipe',
      stderr: 'pipe',
    });
    const [out, err, code] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ]);
    if (code !== 0) {
      const tail = `${out}${err}`.trim().split('\n').slice(-20).join('\n');
      throw new Error(`The check of ${done.phase} failed (${entry.check}):\n${tail}`);
    }
  }
  return entry?.advance === 'owner' ? `Approved by owner: "${done.quote}"` : null;
}
