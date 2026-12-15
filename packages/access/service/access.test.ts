import { beforeAll, expect, test } from 'bun:test';

import { createSpaceServer } from '@repo/access/commands/create-space.server';
import { joinSpaceServer } from '@repo/access/commands/join-space.server';
import { leaveSpaceServer } from '@repo/access/commands/leave-space.server';
import * as ServiceAccess from '@repo/access/service/access';
import * as TestingAccess from '@repo/access/testing/access';
import { Database } from '@repo/sync/service/database';
import { Effect } from 'effect';

const at = '2026-10-28T12:00:00.000Z';
const owner = { userId: 'user-a', organizationId: 'org-a' };
const other = { userId: 'user-b', organizationId: 'org-a' };

// The first PGlite start in a process loads its WASM. On a busy CI runner that
// passed the 5 s timeout of the first test, so it runs here, with its own limit.
beforeAll(async () => {
  await Effect.runPromise(Effect.void.pipe(Effect.provide(TestingAccess.AccessTest())));
}, 30_000);

test('every actor loads its organization and user groups at once, and each of its spaces on request', async () => {
  const result = await Effect.runPromise(
    Effect.gen(function* () {
      const db = yield* Database;
      const access = yield* ServiceAccess.Access;
      yield* createSpaceServer.run({ id: 'design', name: 'Design', at }, { db, actor: owner });
      const before = yield* access.groupsFor(other);
      yield* joinSpaceServer.run({ spaceId: 'design', at }, { db, actor: other });
      const joined = yield* access.groupsFor(other);
      yield* leaveSpaceServer.run({ spaceId: 'design' }, { db, actor: other });
      const left = yield* access.groupsFor(other);
      return { owner: yield* access.groupsFor(owner), before, joined, left };
    }).pipe(Effect.provide(TestingAccess.AccessTest())),
  );
  expect(result.owner).toEqual({
    eager: ['org:org-a', 'user:user-a'],
    lazy: ['space:general', 'space:design'],
  });
  expect(result.before.lazy).toEqual(['space:general']);
  expect(result.joined.lazy).toEqual(['space:general', 'space:design']);
  expect(result.left.lazy).toEqual(['space:general']);
});

test('a repeated create or join returns the stored rows, and changes nothing', async () => {
  const result = await Effect.runPromise(
    Effect.gen(function* () {
      const db = yield* Database;
      const create = (name: string) =>
        createSpaceServer.run({ id: 'design', name, at }, { db, actor: owner });
      const join = () => joinSpaceServer.run({ spaceId: 'design', at }, { db, actor: other });
      const created = [yield* create('Design'), yield* create('Other')];
      const joined = [yield* join(), yield* join()];
      return { created, joined };
    }).pipe(Effect.provide(TestingAccess.AccessTest())),
  );
  const firstChange = result.created[0]?.[0];
  if (!firstChange) {
    throw new Error('The first create must return its saved change.');
  }
  expect(result.created[1]).toEqual([firstChange]);
  expect(result.created[1]?.[0]?.data).toMatchObject({ name: 'Design' });
  expect(result.joined[1]).toEqual(result.joined[0]);
});

test('no one can leave the general space, and only a member can leave a space', async () => {
  const reasons = await Effect.runPromise(
    Effect.gen(function* () {
      const db = yield* Database;
      const general = yield* leaveSpaceServer
        .run({ spaceId: 'general' }, { db, actor: owner })
        .pipe(Effect.flip);
      const outsider = yield* leaveSpaceServer
        .run({ spaceId: 'design' }, { db, actor: other })
        .pipe(Effect.flip);
      return [general, outsider];
    }).pipe(Effect.provide(TestingAccess.AccessTest())),
  );
  expect(reasons).toMatchObject([
    { code: 'general-space', reason: 'No one can leave the general space.' },
    { code: 'not-a-member', reason: 'You are not a member of this space.' },
  ]);
});

test('the group write check passes the actor own groups and its spaces, and fails every other group', async () => {
  const checks = await Effect.runPromise(
    Effect.gen(function* () {
      const db = yield* Database;
      const access = yield* ServiceAccess.Access;
      yield* createSpaceServer.run({ id: 'design', name: 'Design', at }, { db, actor: owner });
      const can = (actor: typeof owner, group: string) => access.canUseGroup(db, actor, group);
      return [
        yield* can(owner, 'org:org-a'),
        yield* can(owner, 'user:user-a'),
        yield* can(owner, 'space:general'),
        yield* can(owner, 'space:design'),
        yield* can(other, 'space:design'),
        yield* can(other, 'user:user-a'),
        yield* can(owner, 'org:org-b'),
        yield* can(owner, 'team:x'),
      ];
    }).pipe(Effect.provide(TestingAccess.AccessTest())),
  );
  expect(checks).toEqual([true, true, true, true, false, false, false, false]);
});
