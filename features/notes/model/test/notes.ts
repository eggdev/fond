import * as Model from '@features/notes/model/notes';
import { accessClient } from '@repo/access/runtime/client';
import { notesClient } from '@repo/notes/runtime/client';
import * as Define from '@repo/sync/contract/define';
import * as Pool from '@repo/sync/runtime/pool';
import * as PoolState from '@repo/sync/testing/pool-state';
import * as Client from '@repo/sync/ui/client';
import { Effect, Layer } from 'effect';
import type { Scope } from 'effect';
import { Component } from 'effect/ui';
import { TestHost } from 'effect/ui/testing';

const Message = Model.NotesMessage;
const client = Define.clientOf([accessClient, notesClient]);
export const at = '2026-12-06T12:00:00.000Z';
export const brief = {
  id: 'n1',
  spaceId: 'general',
  title: 'Design brief',
  createdAt: at,
  updatedAt: at,
};
export const privateNote = { ...brief, id: 'private', spaceId: 'design', title: 'For review' };
const design = { id: 'design', name: 'Design', createdAt: at, updatedAt: at };
export const membership = { id: 'design:u', spaceId: 'design', userId: 'u', joinedAt: at };
const tables = {
  Note: [brief, { ...brief, id: 'n2', title: 'Handover' }, privateNote],
  SpaceNoteCount: [{ id: 'general', spaceId: 'general', noteCount: 99, updatedAt: at }],
  Space: [design],
  Membership: [membership],
};

export const Probe = Component.define(Model.notesDefinition)
  .make({
    ...Model.notesLogic,
    view: (h, model) => {
      const c = Model.notesContent(h.props.spaceId, h.queries, model);
      return h
        .el('span')
        .children(
          [
            c.state,
            c.spaceName,
            c.total,
            c.rows.map((row) => row.title).join(','),
            c.selected?.title,
            c.canSave,
            c.error,
            c.pending ? 'pending' : 'settled',
          ].join('|'),
        );
    },
  })
  .pipe(Component.provide(Model.notesLayers));

type Screen = TestHost.TestRoot<Model.NotesModel, typeof Message.Type, never>;

export function run<E>(
  exercise: (
    screen: Screen,
    pool: Pool.Pool,
  ) => Effect.Effect<void, E, TestHost.TestHost | Client.ClientSync | Scope.Scope>,
  spaceId = 'general',
  cold = false,
) {
  const pool = Pool.createPool(client.commands, client.contracts, {
    stamps: PoolState.testStamps(),
  });
  if (!cold) {
    pool.load(
      PoolState.poolState({ lastSyncId: 1, tables, groups: ['space:general', 'space:design'] }),
    );
  }
  return Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const screen = yield* TestHost.mount(Probe, { spaceId });
        yield* TestHost.settle;
        yield* exercise(screen, pool);
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), Client.ClientSync.layer(pool)))),
  );
}

export function rejectPending(pool: Pool.Pool) {
  pool.settle(
    pool.queue().map(({ id }) => ({
      transactionId: id,
      status: 'rejected',
      syncId: null,
      reason: 'Refused',
      code: 'failed',
    })),
  );
}
