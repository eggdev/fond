import { expect, test } from 'bun:test';

import * as Model from '@features/notes/model/notes';
import * as Harness from '@features/notes/model/test/notes';
import * as Notes from '@repo/notes/contract/notes';
import { Effect } from 'effect';
import { TestHost } from 'effect/ui/testing';

const Message = Model.NotesMessage;
const { brief, membership, Probe, run, rejectPending } = Harness;

test('local edits return immediately and an overlapping refusal cannot replace a newer draft', () =>
  run((screen, pool) =>
    Effect.gen(function* () {
      screen.send(Message.ClickedEdit({ id: brief.id }));
      screen.send(Message.UpdatedTitle({ title: ' Local edit ' }));
      screen.send(Message.SubmittedNote());
      screen.send(Message.SubmittedNote());
      yield* TestHost.settle;
      expect(screen.model()?.mode).toBe('list');
      expect(screen.text()).toEndWith('|pending');
      expect(pool.get(Notes.noteRecord, brief.id)?.title).toBe('Local edit');
      screen.send(Message.ClickedNew());
      screen.send(Message.UpdatedTitle({ title: 'Another note' }));
      rejectPending(pool);
      yield* TestHost.settle;
      expect(screen.model()).toMatchObject({ mode: 'new', title: 'Another note' });
      expect(screen.text()).toEndWith('|settled');
      screen.send(Message.SubmittedNote());
      yield* TestHost.settle;
      expect(screen.model()).toMatchObject({ mode: 'edit', title: 'Local edit', refused: true });
      expect(screen.text()).toContain('not saved');
      screen.send(Message.Retried());
      yield* TestHost.settle;
      expect(screen.model()?.mode).toBe('list');
      expect(screen.text()).toEndWith('|pending');
      expect(pool.queue()).toHaveLength(2);
      expect(pool.get(Notes.noteRecord, brief.id)?.title).toBe('Local edit');
    }),
  ));

test('delete needs confirmation and rejection restores the record with a retry', () =>
  run((screen, pool) =>
    Effect.gen(function* () {
      screen.send(Message.ClickedMore({ id: brief.id }));
      screen.send(Message.ConfirmedDelete());
      screen.send(Message.ClickedDelete({ id: brief.id }));
      screen.send(Message.CancelledAction());
      expect(pool.queue()).toHaveLength(0);
      screen.send(Message.ClickedDelete({ id: brief.id }));
      screen.send(Message.ConfirmedDelete());
      yield* TestHost.settle;
      expect(pool.get(Notes.noteRecord, brief.id)).toBeUndefined();
      rejectPending(pool);
      yield* TestHost.settle;
      expect(screen.model()).toMatchObject({ mode: 'delete', selectedId: brief.id, refused: true });
      expect(screen.text()).toContain('not deleted');
      expect(pool.get(Notes.noteRecord, brief.id)).toEqual(brief);
    }),
  ));

test('a batch refusal recovers both distinct drafts without confusing them with other transactions', () =>
  run((screen, pool) =>
    Effect.gen(function* () {
      for (const title of ['Crew briefing', 'Transfer schedule']) {
        screen.send(Message.ClickedNew());
        screen.send(Message.UpdatedTitle({ title }));
        screen.send(Message.SubmittedNote());
        yield* TestHost.settle;
      }
      expect(screen.text()).toEndWith('|pending');
      rejectPending(pool);
      yield* TestHost.settle;
      expect(screen.model()).toMatchObject({ mode: 'new', refused: true });
      expect(screen.text()).toEndWith('|settled');
      const first = screen.model()?.title;
      screen.send(Message.ClickedClose());
      screen.send(Message.DiscardedDraft());
      expect(screen.model()).toMatchObject({ mode: 'new', refused: true });
      expect([first, screen.model()?.title].toSorted()).toEqual([
        'Crew briefing',
        'Transfer schedule',
      ]);
    }),
  ));

test('a refusal while choosing a space waits until the member returns to Notes', () =>
  run((screen, pool) =>
    Effect.gen(function* () {
      screen.send(Message.ClickedNew());
      screen.send(Message.UpdatedTitle({ title: 'Handoff details' }));
      screen.send(Message.SubmittedNote());
      yield* TestHost.settle;
      screen.send(Message.ChangedTab({ tab: 'spaces' }));
      rejectPending(pool);
      yield* TestHost.settle;
      expect(screen.model()).toMatchObject({ tab: 'spaces', mode: 'list' });
      screen.send(Message.ChangedTab({ tab: 'notes' }));
      expect(screen.model()).toMatchObject({
        tab: 'notes',
        mode: 'new',
        refused: true,
        title: 'Handoff details',
      });
    }),
  ));

test('a refused rename restores the submitted title against the rolled-back note and retries once', () =>
  run((screen, pool) =>
    Effect.gen(function* () {
      screen.send(Message.ClickedEdit({ id: brief.id }));
      screen.send(Message.UpdatedTitle({ title: 'Final brief' }));
      screen.send(Message.SubmittedNote());
      yield* TestHost.settle;
      rejectPending(pool);
      yield* TestHost.settle;
      expect(screen.model()).toMatchObject({
        mode: 'edit',
        refused: true,
        title: 'Final brief',
        original: brief.title,
      });
      expect(screen.text()).toContain('|Design brief|true|Your changes were not saved');
      screen.send(Message.ClickedClose());
      expect(screen.model()?.mode).toBe('discard');
      screen.send(Message.CancelledAction());
      screen.send(Message.Retried());
      yield* TestHost.settle;
      expect(pool.get(Notes.noteRecord, brief.id)?.title).toBe('Final brief');
      expect(pool.queue()).toHaveLength(1);
      expect(pool.refusedInputs()).toEqual([]);
      const transactionId = pool.queue()[0]?.id ?? '';
      pool.settle([{ transactionId, status: 'accepted', syncId: 2, reason: null }]);
      pool.applyDeltas([{ transactionId, syncId: 2, changes: [] }]);
      yield* TestHost.settle;
      expect(screen.model()?.mode).toBe('list');
      expect(screen.text()).toEndWith('|settled');
    }),
  ));

const submitAndLeave = (spaceId: string) =>
  Effect.scoped(
    Effect.gen(function* () {
      const source = yield* TestHost.mount(Probe, { spaceId });
      yield* TestHost.settle;
      source.send(Message.ClickedNew());
      source.send(Message.UpdatedTitle({ title: 'Private schedule' }));
      source.send(Message.SubmittedNote());
      yield* TestHost.settle;
      expect(source.text()).toEndWith('|pending');
    }),
  );

test('a refusal after navigation belongs to the original space until discarded', () =>
  run((other, pool) =>
    Effect.gen(function* () {
      yield* submitAndLeave('design');
      rejectPending(pool);
      yield* TestHost.settle;
      expect(other.model()).toMatchObject({ mode: 'list', title: '' });
      expect(JSON.stringify(pool.snapshot())).not.toContain('Private schedule');
      yield* Effect.scoped(
        Effect.gen(function* () {
          const back = yield* TestHost.mount(Probe, { spaceId: 'design' });
          yield* TestHost.settle;
          expect(back.model()).toMatchObject({
            mode: 'new',
            refused: true,
            title: 'Private schedule',
          });
          back.send(Message.ClickedClose());
          back.send(Message.DiscardedDraft());
          yield* TestHost.settle;
          expect(back.model()?.mode).toBe('list');
        }),
      );
      const again = yield* TestHost.mount(Probe, { spaceId: 'design' });
      yield* TestHost.settle;
      expect(again.model()).toMatchObject({ mode: 'list', title: '' });
      expect(pool.refusedInputs()).toEqual([]);
    }),
  ));

test.each(['pending', 'refused'])(
  'revocation forgets %s retry input even with no space screen',
  (status) =>
    run((_other, pool) =>
      Effect.gen(function* () {
        yield* submitAndLeave('design');
        if (status === 'refused') {
          rejectPending(pool);
          expect(pool.refusedInputs()).toHaveLength(1);
        }
        pool.applyDeltas([
          {
            transactionId: null,
            syncId: 2,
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
        expect(pool.refusedInputs()).toEqual([]);
        pool.applyDeltas([
          {
            transactionId: null,
            syncId: 3,
            changes: [
              {
                action: 'upsert',
                model: 'Membership',
                id: membership.id,
                data: membership,
                groups: ['space:design'],
              },
            ],
          },
        ]);
        rejectPending(pool);
        const back = yield* TestHost.mount(Probe, { spaceId: 'design' });
        yield* TestHost.settle;
        expect(back.text()).toStartWith('ready|Design|');
        expect(back.model()).toMatchObject({ mode: 'list', title: '' });
        expect(pool.refusedInputs()).toEqual([]);
      }),
    ),
);

test('switching accounts drops a refusal that arrived while away from General', () =>
  run(
    (other, pool) =>
      Effect.gen(function* () {
        pool.confirmActor({ organizationId: 'org', userId: 'alex' });
        yield* submitAndLeave('general');
        rejectPending(pool);
        expect(pool.refusedInputs()).toHaveLength(1);
        pool.confirmActor({ organizationId: 'org', userId: 'bea' });
        expect(pool.refusedInputs()).toEqual([]);
        pool.applyGroups(['space:general'], []);
        const back = yield* TestHost.mount(Probe, { spaceId: 'general' });
        yield* TestHost.settle;
        expect(back.text()).toStartWith('ready|General|0|');
        expect(back.model()).toMatchObject({ mode: 'list', title: '' });
        expect(other.model()?.title).toBe('');
      }),
    'design',
  ));

test.each([false, true])(
  'discard on another screen resolves the same refusal but preserves newer typing (edited: %s)',
  (edited) =>
    run((first, pool) =>
      Effect.gen(function* () {
        const other = yield* TestHost.mount(Probe, { spaceId: 'general' });
        yield* TestHost.settle;
        first.send(Message.ClickedNew());
        first.send(Message.UpdatedTitle({ title: 'Original attempt' }));
        first.send(Message.SubmittedNote());
        yield* TestHost.settle;
        rejectPending(pool);
        yield* TestHost.settle;
        expect(other.model()).toMatchObject({
          mode: 'new',
          title: 'Original attempt',
          refused: true,
        });
        if (edited) {
          other.send(Message.UpdatedTitle({ title: 'Revised plan' }));
        }
        first.send(Message.ClickedClose());
        first.send(Message.DiscardedDraft());
        yield* TestHost.settle;
        expect(first.model()?.mode).toBe('list');
        expect(other.model()).toMatchObject(
          edited
            ? { mode: 'new', title: 'Revised plan', refused: false }
            : { mode: 'list', title: '' },
        );
      }),
    ),
);
