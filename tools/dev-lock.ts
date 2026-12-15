import { mkdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export const isAlive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

const staleLockGraceMs = 1000;
const errorCode = (error: unknown) => (error as NodeJS.ErrnoException)?.code;

export function unlinkIfPresent(file: string) {
  try {
    unlinkSync(file);
  } catch (error) {
    if (errorCode(error) !== 'ENOENT') {
      throw error;
    }
  }
}

/**
 * Takes the lock file. When a live process holds it, waits for that process to
 * finish its starts. A lock from a process that has ended is taken over.
 */
export async function acquireLock(file: string, timeoutMs = 120_000): Promise<() => void> {
  mkdirSync(path.dirname(file), { recursive: true });
  const until = Date.now() + timeoutMs;
  for (;;) {
    try {
      writeFileSync(file, String(process.pid), { flag: 'wx' });
      return () => unlinkIfPresent(file);
    } catch (error) {
      if (errorCode(error) !== 'EEXIST') {
        throw error;
      }
      let content: string;
      let ageMs: number;
      try {
        content = readFileSync(file, 'utf-8').trim();
        ageMs = Date.now() - statSync(file).mtimeMs;
      } catch (readError) {
        if (errorCode(readError) === 'ENOENT') {
          continue;
        }
        throw readError;
      }
      const holder = content === '' ? Number.NaN : Number(content);
      const validPid = Number.isInteger(holder) && holder > 0;
      if (validPid && isAlive(holder)) {
        if (Date.now() > until) {
          throw new Error(
            `Another dev run (PID ${holder}) holds ${file}. Wait for it, or stop it.`,
            { cause: error },
          );
        }
        await Bun.sleep(250);
      } else if (!validPid && ageMs <= staleLockGraceMs) {
        if (Date.now() > until) {
          throw new Error(`Another dev run is initializing ${file}. Wait for it, or stop it.`, {
            cause: error,
          });
        }
        await Bun.sleep(50);
      } else {
        unlinkIfPresent(file);
      }
    }
  }
}
