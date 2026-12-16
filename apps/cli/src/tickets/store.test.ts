import { Database } from 'bun:sqlite';
import { expect, test } from 'bun:test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

import * as Git from '@/git';
import * as GitRepo from '@/testing/git-repo';
import * as Change from '@/tickets/change';
import * as Store from '@/tickets/store';

test('each worktree of a project opens one store file in the git common directory', async () => {
  await using repo = await GitRepo.gitRepo({});
  const other = path.join(repo.parent, 'other');
  await Git.gitOrThrow(repo.root, 'worktree', 'add', '--quiet', '-b', 'other', other);
  expect(await Store.storeFile(other)).toBe(
    path.join(repo.root, '.git', 'clutch', 'tickets.sqlite'),
  );
  {
    using store = await Store.openStore(repo.root);
    const ticket = { prefix: 'T', title: 'One', description: 'x', kind: null, hold: false };
    Change.addTicket(store, 'owner', { ...ticket, source: null });
  }
  using store = await Store.openStore(other);
  expect(store.ticket('T-1000').title).toBe('One');
  expect(await Git.gitOrThrow(repo.root, 'status', '--porcelain')).toBe('');
});

test('two projects open two store files', async () => {
  await using shop = await GitRepo.gitRepo({});
  await using blog = await GitRepo.gitRepo({});
  expect(await Store.storeFile(shop.root)).not.toBe(await Store.storeFile(blog.root));
  await expect(Store.storeFile(shop.parent)).rejects.toThrow('inside a git checkout');
});

test('a store of version 1 opens, and its tickets have no hold reason', async () => {
  await using repo = await GitRepo.gitRepo({});
  const file = await Store.storeFile(repo.root);
  await mkdir(path.dirname(file), { recursive: true });
  {
    using store = new Store.TicketStore(file);
    Change.addTicket(store, 'owner', {
      prefix: 'T',
      title: 'One',
      description: 'x',
      kind: null,
      hold: true,
      source: null,
    });
    store.db.exec('ALTER TABLE tickets DROP COLUMN hold_reason; PRAGMA user_version=1;');
  }
  {
    using old = new Database(file);
    expect(old.query('PRAGMA user_version').get()).toEqual({ user_version: 1 });
  }
  using store = new Store.TicketStore(file);
  expect(store.ticket('T-1000')).toMatchObject({ hold: true, holdReason: null });
});
