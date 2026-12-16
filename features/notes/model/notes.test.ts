import { expect, test } from 'bun:test';

import * as Model from '@features/notes/model/notes';
import * as Harness from '@features/notes/model/test/notes';
import * as Notes from '@repo/notes/contract/notes';
import * as PoolState from '@repo/sync/testing/pool-state';
import { Effect, Option } from 'effect';
import { TestHost } from 'effect/ui/testing';

const Message = Model.NotesMessage;
const { at, brief, privateNote, membership, Probe, run } = Harness;

test('General waits for a real snapshot, offers retry after refusal and only then allows adding', () =>
  run(
    (screen, pool) =>
      Effect.gen(function* () {
        expect(screen.text()).toStartWith('loading|General|');
        expect(pool.requestedGroups()).toEqual(['space:general']);
        screen.send(Message.ClickedNew());
        expect(screen.model()?.mode).toBe('list');
        pool.refuseGroup('space:general');
        yield* TestHost.settle;
        expect(screen.text()).toStartWith('error|General|');
        screen.send(Message.Retried());
        yield* TestHost.settle;
        pool.applyGroups(['space:general'], []);
        yield* TestHost.settle;
        expect(screen.text()).toStartWith('ready|General|0|');
        screen.send(Message.ClickedNew());
        expect(screen.model()?.mode).toBe('new');
      }),
    'general',
    true,
  ));

test('live title filtering, tab changes and closing detail retain the original result position', () =>
  run((screen, pool) =>
    Effect.gen(function* () {
      screen.send(Message.UpdatedQuery({ query: '  BRIEF ' }));
      screen.send(Message.ChangedPage({ page: 2 }));
      screen.send(Message.OpenedSearch());
      screen.send(Message.UpdatedQuery({ query: 'handover' }));
      expect(screen.model()?.page).toBe(0);
      screen.send(Message.CancelledSearch());
      screen.send(Message.ChangedTab({ tab: 'spaces' }));
      screen.send(Message.ChangedTab({ tab: 'notes' }));
      screen.send(Message.OpenedNote({ id: brief.id }));
      yield* TestHost.settle;
      expect(screen.text()).toStartWith('ready|General|2|Design brief|Design brief|');
      pool.run(Notes.renameNote, { id: brief.id, title: 'Release plan' });
      yield* TestHost.settle;
      expect(screen.text()).toStartWith('ready|General|2||Release plan|');
      screen.send(Message.ClickedClose());
      expect(screen.model()).toMatchObject({ mode: 'list', query: '  BRIEF ', page: 2 });
    }),
  ));

test('back protects drafts and returning from edit restores detail, then the filtered list', () =>
  run((screen, pool) =>
    Effect.gen(function* () {
      screen.send(Message.UpdatedQuery({ query: 'design' }));
      screen.send(Message.OpenedNote({ id: brief.id }));
      screen.send(Message.ClickedEdit({ id: brief.id }));
      screen.send(Message.SubmittedNote());
      screen.send(Message.UpdatedTitle({ title: '   ' }));
      screen.send(Message.SubmittedNote());
      screen.send(Message.UpdatedTitle({ title: 'a'.repeat(Notes.maxTitleLength + 1) }));
      screen.send(Message.SubmittedNote());
      yield* TestHost.settle;
      expect(screen.text()).toContain('Use at most');
      expect(pool.queue()).toHaveLength(0);
      screen.send(Message.UpdatedTitle({ title: 'Local edit' }));
      screen.send(Message.ChangedTab({ tab: 'spaces' }));
      screen.send(Message.ClickedClose());
      expect(screen.model()).toMatchObject({ mode: 'discard', tab: 'notes' });
      screen.send(Message.CancelledAction());
      expect(screen.model()).toMatchObject({ mode: 'edit', title: 'Local edit' });
      screen.send(Message.ClickedClose());
      screen.send(Message.DiscardedDraft());
      expect(screen.model()).toMatchObject({ mode: 'detail', selectedId: 'n1', title: '' });
      screen.send(Message.ClickedClose());
      expect(screen.model()).toMatchObject({ mode: 'list', query: 'design' });
      expect(pool.queue()).toHaveLength(0);
    }),
  ));

test('live changes refresh a pristine edit, protect a dirty one and block saving a deleted note', () =>
  run((screen, pool) =>
    Effect.gen(function* () {
      screen.send(Message.ClickedEdit({ id: brief.id }));
      pool.run(Notes.renameNote, { id: brief.id, title: 'Revision 1' });
      yield* TestHost.settle;
      expect(screen.model()?.title).toBe('Revision 1');
      screen.send(Message.UpdatedTitle({ title: 'Local draft' }));
      pool.run(Notes.renameNote, { id: brief.id, title: 'Revision 2' });
      yield* TestHost.settle;
      expect(screen.text()).toContain('changed on another device');
      pool.run(Notes.deleteNote, { id: brief.id });
      yield* TestHost.settle;
      expect(screen.text()).toContain('This note was deleted');
      screen.send(Message.SubmittedNote());
      expect(screen.model()).toMatchObject({ mode: 'edit', title: 'Local draft' });
      expect(pool.queue()).toHaveLength(3);
    }),
  ));

test('losing membership hides cached rows and clears private drafts, search and recovery state', () =>
  run(
    (screen, pool) =>
      Effect.gen(function* () {
        expect(screen.text()).toStartWith('ready|Design|1|For review|');
        screen.send(Message.UpdatedQuery({ query: 'review' }));
        screen.send(Message.ClickedEdit({ id: privateNote.id }));
        screen.send(Message.UpdatedTitle({ title: 'Private draft' }));
        pool.applyDeltas([
          {
            syncId: 2,
            transactionId: null,
            changes: [
              {
                action: 'delete',
                model: 'Membership',
                id: membership.id,
                data: null,
                groups: ['space:design'],
              },
            ],
          },
        ]);
        yield* TestHost.settle;
        expect(screen.text()).toStartWith('unavailable|Design|0||');
        screen.send(Message.ClickedEdit({ id: privateNote.id }));
        screen.send(Message.ClickedNew());
        expect(screen.model()).toMatchObject({
          mode: 'list',
          title: '',
          original: '',
          query: '',
          retry: Option.none(),
        });
        expect(pool.queue()).toHaveLength(0);
      }),
    'design',
  ));

test('row dates distinguish today in the device timezone from older notes and bad timestamps', () => {
  const now = Date.parse(at);
  expect(Model.noteDate(at, now)).toBe(
    new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(now),
  );
  expect(Model.noteDate(at, now + 86_400_000)).toBe(
    new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(now),
  );
  expect(Model.noteDate('not a date', now)).toBe('Unknown date');
});

test('switching actors resets an empty General list and ignores late writes and loads', () =>
  run((screen, pool) =>
    Effect.gen(function* () {
      const actor = { userId: 'alex', organizationId: 'west' };
      pool.load({
        ...PoolState.poolState({ lastSyncId: 1, tables: {}, groups: ['space:general'] }),
        actor,
      });
      yield* TestHost.settle;
      expect(screen.text()).toStartWith('ready|General|0|');
      screen.send(Message.OpenedSearch());
      screen.send(Message.UpdatedQuery({ query: 'private search' }));
      screen.send(Message.ClickedNew());
      screen.send(Message.UpdatedTitle({ title: 'Private draft' }));
      const revision = screen.model()?.revision ?? 0;
      expect(pool.confirmActor({ ...actor })).toBe(true);
      yield* TestHost.settle;
      expect(screen.model()?.title).toBe('Private draft');

      expect(pool.confirmActor({ ...actor, organizationId: 'east' })).toBe(false);
      // The event can beat the queued query notification. The command must recheck the actor.
      screen.send(Message.SubmittedNote());
      yield* TestHost.settle;
      expect(pool.queue()).toHaveLength(0);
      expect(screen.text()).toStartWith('loading|General|0|');
      expect(pool.requestedGroups()).toContain('space:general');
      screen.send(Message.LoadedSpace({ loaded: true, revision }));
      expect(screen.model()).toMatchObject({
        mode: 'list',
        title: '',
        query: '',
        searchOpen: false,
        retry: Option.none(),
        load: 'waiting',
      });
      pool.applyGroups(['space:general'], []);
      yield* TestHost.settle;
      expect(screen.text()).toStartWith('ready|General|0|');
      screen.send(Message.ClickedNew());
      screen.send(Message.UpdatedTitle({ title: 'Another draft' }));
      expect(pool.confirmActor({ userId: 'bea', organizationId: 'east' })).toBe(false);
      yield* TestHost.settle;
      expect(screen.model()).toMatchObject({ mode: 'list', title: '', load: 'waiting' });
    }),
  ));

test('the live queue follows a pending write into another space and back', () =>
  run((screen, pool) =>
    Effect.gen(function* () {
      const transactionId = pool.run(Notes.renameNote, { id: brief.id, title: 'Delayed' });
      const other = yield* TestHost.mount(Probe, { spaceId: 'design' });
      yield* TestHost.settle;
      expect(screen.text()).toEndWith('|pending');
      expect(other.text()).toEndWith('|pending');
      pool.settle([{ transactionId, status: 'accepted', syncId: 2, reason: null }]);
      yield* TestHost.settle;
      expect(other.text()).toEndWith('|pending');
      pool.applyDeltas([{ transactionId, syncId: 2, changes: [] }]);
      yield* TestHost.settle;
      expect(screen.text()).toEndWith('|settled');
      expect(other.text()).toEndWith('|settled');
    }),
  ));
