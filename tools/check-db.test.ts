import { expect, test } from 'bun:test';

import * as CheckDb from '@tools/check-db';
import { inRepo } from '@tools/testing/in-repo';

test('numbered SQL migrations that apply cleanly pass', async () => {
  const problems = await inRepo(
    {
      'packages/demo/repo/migrations/.gitkeep': '',
      'packages/demo/repo/migrations/0001_init.sql':
        'CREATE TABLE IF NOT EXISTS items (id TEXT PRIMARY KEY, title TEXT NOT NULL);\n',
      'packages/demo/repo/migrations/0002_add_notes.sql':
        'ALTER TABLE items ADD COLUMN body TEXT;\n',
      'packages/plain/package.json': '{}',
    },
    CheckDb.checkDb,
  );
  expect(problems).toEqual([]);
});

test('non-SQL entries and duplicate migration prefixes fail with the fix', async () => {
  const problems = await inRepo(
    {
      'packages/demo/repo/migrations/.gitkeep': '',
      'packages/demo/repo/migrations/20261028120000_init/migration.sql': 'SELECT 1;',
      'packages/demo/repo/migrations/bad-name.sql': 'SELECT 1;',
      'packages/demo/repo/migrations/0001_first.sql': 'CREATE TABLE a (id TEXT PRIMARY KEY);',
      'packages/demo/repo/migrations/0001_second.sql': 'CREATE TABLE b (id TEXT PRIMARY KEY);',
    },
    CheckDb.checkDb,
  );
  expect(problems).toEqual([
    'packages/demo/repo/migrations/0001_second.sql: shares migration number 0001 with `0001_first.sql`. Give each migration a unique 4-digit prefix.',
    'packages/demo/repo/migrations/20261028120000_init: expected a numbered SQL migration file like `0001_init.sql`. Rename or remove this entry.',
    'packages/demo/repo/migrations/bad-name.sql: expected a numbered SQL migration file like `0001_init.sql`. Rename or remove this entry.',
  ]);
});

test('invalid SQL or an empty migration fails against SQLite', async () => {
  const broken = await inRepo(
    {
      'packages/demo/repo/migrations/0001_broken.sql': 'CREATE TABL broken (id TEXT);',
    },
    CheckDb.checkDb,
  );
  expect(broken).toHaveLength(1);
  expect(broken[0]).toContain(
    'packages/demo/repo/migrations/0001_broken.sql: SQLite rejected this migration',
  );

  const empty = await inRepo(
    {
      'packages/demo/repo/migrations/0001_empty.sql': '-- comment only\n',
    },
    CheckDb.checkDb,
  );
  expect(empty).toEqual([
    'packages/demo/repo/migrations/0001_empty.sql: contains no SQL statements.',
  ]);
});
