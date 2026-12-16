import { randomUUID } from 'node:crypto';
import { link, mkdir, open, readFile, rename, stat, unlink } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';

/**
 * The lock that runs one deploy of a repository at a time on this machine, so
 * a proof never runs against another deploy's code. It lives in
 * `$XDG_STATE_HOME/clutch/<owner>/<repo>/`, by default under `~/.local/state`,
 * and only the user can read it.
 */

/** The state folder of `repo`, as `owner/name`. Throws on any other shape. */
export function stateDir(repo: string) {
  const name = repo.trim().toLowerCase();
  const parts = name.split('/');
  if (parts.length !== 2 || parts.some((part) => !/^[\w.-]+$/u.test(part) || /^\.+$/u.test(part))) {
    throw new Error(`${JSON.stringify(repo)} is not an owner/name repository.`);
  }
  const state = process.env['XDG_STATE_HOME'] || path.join(homedir(), '.local', 'state');
  return path.join(state, 'clutch', ...parts);
}

/** Creates `dir` for the user alone, and refuses one that others can read or write. */
async function privateDir(dir: string) {
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const { mode } = await stat(dir);
  if ((mode & 0o077) !== 0) {
    throw new Error(
      `${dir} is open to other users (mode ${(mode & 0o777).toString(8)}). Run chmod 700 ${dir}, then deploy again.`,
    );
  }
}

function alive(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}

const code = (error: unknown) => (error as NodeJS.ErrnoException).code;

/** Runs `step`, where a file that is already gone, or already there, is no error. */
async function quietly(step: Promise<unknown>) {
  try {
    await step;
  } catch (error) {
    if (code(error) !== 'ENOENT' && code(error) !== 'EEXIST') {
      throw error;
    }
  }
}

/** The text of `file`, or nothing when it is gone. */
async function read(file: string) {
  try {
    return await readFile(file, 'utf-8');
  } catch (error) {
    if (code(error) === 'ENOENT') {
      return '';
    }
    throw error;
  }
}

/** How long ago `file` changed, in milliseconds, or 0 when it is gone. */
async function age(file: string) {
  try {
    const info = await stat(file);
    return Date.now() - info.mtimeMs;
  } catch (error) {
    if (code(error) === 'ENOENT') {
      return 0;
    }
    throw error;
  }
}

/** Creates the lock file only when none exists. Returns false when another holds it. */
async function create(file: string, holder: string) {
  try {
    const handle = await open(file, 'wx', 0o600);
    try {
      await handle.writeFile(holder);
    } finally {
      await handle.close();
    }
    return true;
  } catch (error) {
    if (code(error) === 'EEXIST') {
      return false;
    }
    throw error;
  }
}

/**
 * The text of `file` when its holder is gone: its process is dead, or it is
 * empty and older than a minute, so its holder died between create and write.
 * Otherwise null, also when the file is gone.
 */
async function staleText(file: string) {
  const text = await read(file);
  const pid = Number(text.split(' ')[1]);
  const stale = text ? !alive(pid) : (await age(file)) > 60_000;
  return stale ? text : null;
}

/**
 * Moves `file` aside by an atomic rename to a unique name, so only one
 * contender's move succeeds. When the file it moved is not the one with the
 * `stale` text, a newer holder took it in between, so it puts that file back.
 */
async function moveAside(file: string, stale: string) {
  const aside = `${file}.stale-${randomUUID()}`;
  try {
    await rename(file, aside);
  } catch (error) {
    if (code(error) === 'ENOENT') {
      return;
    }
    throw error;
  }
  if ((await read(aside)) !== stale) {
    await quietly(link(aside, file));
  }
  await quietly(unlink(aside));
}

/**
 * Moves a stale lock aside. One contender at a time does it, under the
 * takeover guard, which holds a token and the process id like the lock. A
 * guard expires only when its holder is gone, so a holder that is paused for
 * a while keeps it. Right before the move, the contender checks that the
 * guard still holds its token and the lock still holds the stale text, so it
 * never moves the live lock of another process. Returns whether it moved it.
 */
async function takeOver(file: string, stale: string) {
  const guard = `${file}.takeover`;
  const holder = `${randomUUID()} ${process.pid}\n`;
  if (!(await create(guard, holder))) {
    const expired = await staleText(guard);
    if (expired !== null) {
      await moveAside(guard, expired);
    }
    return false;
  }
  try {
    if ((await read(guard)) !== holder || (await read(file)) !== stale) {
      return false;
    }
    await moveAside(file, stale);
    return true;
  } finally {
    if ((await read(guard)) === holder) {
      await quietly(unlink(guard));
    }
  }
}

/**
 * Takes the `name` lock of `dir`, by default the deploy lock, waiting while
 * another process holds it, and returns its release. The Sprig promoter takes
 * the `sprig` lock, so two of its ticks never overlap. The lock file holds a random token and the process id.
 * The release removes the file only while it still holds this token. A lock
 * whose process is gone, or an empty one older than a minute, is stale.
 */
export async function lock(dir: string, log: (line: string) => void, name = 'deploy') {
  await privateDir(dir);
  const file = path.join(dir, `${name}.lock`);
  const holder = `${randomUUID()} ${process.pid}\n`;
  let told = false;
  while (!(await create(file, holder))) {
    const stale = await staleText(file);
    if (stale !== null && (await takeOver(file, stale))) {
      continue;
    }
    if (!told) {
      log(`Another ${name} holds ${file}. Waiting for it.`);
      told = true;
    }
    await Bun.sleep(100);
  }
  return async () => {
    if ((await read(file)) === holder) {
      await quietly(unlink(file));
    }
  };
}
