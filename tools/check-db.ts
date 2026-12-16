import { Database } from 'bun:sqlite';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * Checks every package with a `repo/migrations/` folder:
 *
 * - each entry (other than `.gitkeep`) is a numbered `<NNNN>_<name>.sql` file
 *   with a unique 4-digit prefix and non-empty SQL statements
 * - every migration applies cleanly to a fresh in-memory SQLite database
 *
 * See docs/contributing/setup/migrations.md.
 */
const sqlFileName = /^(\d{4})_([a-z0-9][a-z0-9_-]*)\.sql$/u;

function splitSqlStatements(source: string): string[] {
  return source
    .split(/;\s*(?:\r?\n|$)/u)
    .map((chunk) => chunk.replaceAll(/--[^\n]*$/gmu, '').trim())
    .filter((chunk) => chunk.length > 0);
}

/** Each `packages/*` folder with a `repo/migrations/` directory. */
export function databasePackages(root: string): string[] {
  const packages = path.join(root, 'packages');
  if (!existsSync(packages)) {
    return [];
  }
  return readdirSync(packages, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => `packages/${entry.name}`)
    .filter((folder) => existsSync(path.join(root, folder, 'repo', 'migrations')))
    .toSorted();
}

/** Layout and numbering problems in one package's `repo/migrations/` folder. */
export function layoutProblems(root: string, folder: string): string[] {
  const migrations = path.join(root, folder, 'repo', 'migrations');
  if (!existsSync(migrations)) {
    return [`${folder}/repo/migrations/ is missing. Restore it with a \`.gitkeep\`.`];
  }
  const problems: string[] = [];
  const seenNumbers = new Map<number, string>();
  for (const entry of readdirSync(migrations, { withFileTypes: true }).toSorted((a, b) =>
    a.name.localeCompare(b.name),
  )) {
    const where = `${folder}/repo/migrations/${entry.name}`;
    if (entry.name === '.gitkeep') {
      continue;
    }
    if (!entry.isFile() || !sqlFileName.test(entry.name)) {
      problems.push(
        `${where}: expected a numbered SQL migration file like \`0001_init.sql\`. Rename or remove this entry.`,
      );
      continue;
    }
    const match = sqlFileName.exec(entry.name);
    const id = Number(match?.[1] ?? '0');
    const previous = seenNumbers.get(id);
    if (previous) {
      problems.push(
        `${where}: shares migration number ${match?.[1]} with \`${previous}\`. Give each migration a unique 4-digit prefix.`,
      );
    } else {
      seenNumbers.set(id, entry.name);
    }
  }
  return problems;
}

/** Verifies every migration in one package applies cleanly on a fresh SQLite database. */
export function applyProblems(root: string, folder: string): string[] {
  const migrationsDir = path.join(root, folder, 'repo', 'migrations');
  const files = readdirSync(migrationsDir)
    .filter((name) => sqlFileName.test(name))
    .toSorted((a, b) => a.localeCompare(b));
  if (files.length === 0) {
    return [];
  }
  const db = new Database(':memory:');
  try {
    for (const file of files) {
      const fullPath = path.join(migrationsDir, file);
      const statements = splitSqlStatements(readFileSync(fullPath, 'utf-8'));
      if (statements.length === 0) {
        return [`${folder}/repo/migrations/${file}: contains no SQL statements.`];
      }
      try {
        db.exec('BEGIN IMMEDIATE');
        for (const statement of statements) {
          db.exec(statement);
        }
        db.exec('COMMIT');
      } catch (error) {
        try {
          db.exec('ROLLBACK');
        } catch {
          // Ignore rollback failure when transaction is already inactive.
        }
        const message = error instanceof Error ? error.message : String(error);
        return [`${folder}/repo/migrations/${file}: SQLite rejected this migration (${message}).`];
      }
    }
    return [];
  } finally {
    db.close();
  }
}

export function checkDb(root: string): string[] {
  return databasePackages(root).flatMap((folder) => {
    const layout = layoutProblems(root, folder);
    return layout.length ? layout : applyProblems(root, folder);
  });
}

if (import.meta.main) {
  const problems = checkDb(process.cwd());
  if (problems.length) {
    console.error(
      [
        `Database check failed (${problems.length}).`,
        'See docs/contributing/setup/migrations.md.',
        '',
        ...problems,
      ].join('\n'),
    );
    process.exitCode = 1;
  } else {
    console.log('Each SQL migration is numbered cleanly and applies on SQLite.');
  }
}
