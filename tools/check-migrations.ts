import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import * as CheckBase from '@tools/check-base';
import * as KickoffStrip from '@tools/kickoff-strip';

/**
 * A migration that reached `main` never changes. Migration `.sql` files live
 * in a folder named `migrations` under apps/, features/ or packages/. This check compares
 * the working tree with a base commit on `main` and rejects a change, rename or
 * deletion of a migration that the base already has. A new migration passes.
 * Other files in the folder, such as the migration tool's journal, can change.
 *
 * Kickoff's first pull request replaces the notes example, so against the
 * template's starter (see `starterAt` in tools/kickoff-strip.ts) a deleted
 * migration passes. A change or a rename still fails there.
 *
 * The base comes from tools/check-base.ts. A repository with no remote default
 * branch has nothing on `main` yet, so the check passes. So does the first
 * push to `main`, whose base is the zero commit.
 */
const migration = /^(?:apps|features|packages)\/(?:.+\/)?migrations\/.+\.sql$/u;
const dialectPattern = /\bdialect\s*:\s*['"]([^'"]+)['"]/u;

function git(root: string, ...args: string[]): string | null {
  const run = Bun.spawnSync(['git', '-C', root, ...args]);
  return run.exitCode === 0 ? run.stdout.toString().trim() : null;
}

/**
 * Whether the package switched database dialect or dropped `drizzle.config.ts`
 * (moving from Drizzle to Effect SQL migrations) between `base` and the working tree.
 */
function migrationToolChanged(root: string, base: string, migrationFile: string): boolean {
  const pkgMatch = /^(packages\/[^/]+)\/repo\/migrations\//u.exec(migrationFile);
  if (!pkgMatch?.[1]) {
    return false;
  }
  const configPath = `${pkgMatch[1]}/drizzle.config.ts`;
  const before = git(root, 'show', `${base}:${configPath}`);
  if (before === null) {
    return false;
  }
  const afterPath = path.join(root, configPath);
  if (!existsSync(afterPath)) {
    return true;
  }
  const beforeDialect = dialectPattern.exec(before)?.[1];
  const afterDialect = dialectPattern.exec(readFileSync(afterPath, 'utf-8'))?.[1];
  return Boolean(beforeDialect && afterDialect && beforeDialect !== afterDialect);
}

function describe(status: string, after: string | undefined): string {
  if (status.startsWith('D')) {
    return 'is deleted';
  }
  if (status.startsWith('R')) {
    return `is renamed to ${after}`;
  }
  return 'is changed';
}

export function checkMigrations(root: string, base: string | null, starter = false): string[] {
  if (!base) {
    return [];
  }
  const listed = git(root, 'diff', '--name-status', '-M', base);
  if (listed === null) {
    throw new Error(`git diff against ${base} failed.`);
  }
  const errors: string[] = [];
  for (const line of listed.split('\n').filter(Boolean)) {
    const [status, before, after] = line.split('\t');
    if (status === undefined || before === undefined) {
      throw new Error(`git diff returned a malformed migration entry: ${line}`);
    }
    if (
      status.startsWith('A') ||
      (starter && status.startsWith('D')) ||
      !migration.test(before) ||
      (status.startsWith('D') && migrationToolChanged(root, base, before))
    ) {
      continue;
    }
    errors.push(`${before} ${describe(status, after)}. It reached main, so it never changes.`);
  }
  return errors;
}

if (import.meta.main) {
  const root = process.cwd();
  const base = CheckBase.findBase(root, process.env['CHECK_BASE']);
  const errors = checkMigrations(
    root,
    base,
    base !== null && (await KickoffStrip.starterAt(root, base)),
  );
  if (errors.length > 0) {
    console.error(
      [
        `Migration check failed (${errors.length}).`,
        'Restore the merged migration, and write a new migration that makes the change.',
        '',
        ...errors,
      ].join('\n'),
    );
    process.exitCode = 1;
  } else {
    console.log(
      base ? 'No merged migration changed.' : 'No origin/main yet. No migration has merged.',
    );
  }
}
