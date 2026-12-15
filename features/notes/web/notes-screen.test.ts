import { expect, test } from 'bun:test';

import * as Gate from '@features/notes/gate';
import { NotesScreen } from '@features/notes/web/notes-screen';
import { accessClient } from '@repo/access/runtime/client';
import * as Notes from '@repo/notes/contract/notes';
import { notesClient } from '@repo/notes/runtime/client';
import * as Define from '@repo/sync/contract/define';
import * as Pool from '@repo/sync/runtime/pool';
import * as PoolState from '@repo/sync/testing/pool-state';
import { withoutNetwork } from '@repo/sync/testing/without-network';
import * as Client from '@repo/sync/ui/client';
import { Effect, Layer } from 'effect';
import { Route, Router } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

const fieldWithValue = (value: string): Locator.Locator =>
  Locator.make(`Note title ${value}`, (root) =>
    Locator.elements(root).filter(
      (node) => node.attrs?.['aria-label'] === 'Note title' && node.props?.['value'] === value,
    ),
  );
const unsupported = () => {
  throw new Error('Unexpected HTML host operation');
};
const blurCalls: Element[] = [];
const htmlHost = Layer.succeed(Html.Host, {
  blur: (element) => {
    blurCalls.push(element);
  },
  focus: unsupported,
  scrollIntoView: unsupported,
  measure: unsupported,
  select: unsupported,
  requestSubmit: unsupported,
  showPicker: unsupported,
});
const routes = Route.union({ Notes: Route.make('/notes') });

test('the Effect UI notes view adds and renames through the durable pool', async () => {
  const client = Define.clientOf([accessClient, notesClient]);
  const pool = Pool.createPool(
    client.commands,
    {
      records: client.contracts.flatMap((contract) => contract.records),
      commands: client.contracts.flatMap((contract) => contract.commands),
    },
    { stamps: PoolState.testStamps() },
  );
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(NotesScreen, { spaceId: 'general' });
        const field = HtmlLocator.role('textbox', { name: 'New note' });
        yield* play
          .expect(Locator.text('No notes yet. Type a title above, then press Add.'))
          .toExist();
        yield* play.type(field, '   ');
        yield* play.click(HtmlLocator.role('button', { name: 'Add' }));
        expect(pool.queue()).toHaveLength(0);
        yield* play.type(field, 'Draft');
        yield* play.click(HtmlLocator.role('button', { name: 'Add' }));
        const title = HtmlLocator.role('textbox', { name: 'Note title' });
        yield* play.expect(title).toHaveValue('Draft');
        yield* play.type(title, 'Renamed');
        yield* play.fire(title, 'blur', {});
        yield* play.expect(title).toHaveValue('Renamed');
        expect(pool.ids(Notes.noteRecord)).toHaveLength(1);
        const id = pool.ids(Notes.noteRecord)[0];
        if (id === undefined) {
          throw new Error('The note was not created.');
        }
        expect(pool.get(Notes.noteRecord, id)?.title).toBe('Renamed');
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(
          TestHost.layer(),
          htmlHost,
          Client.ClientSync.layer(pool),
          Router.memory({ routes, url: '/notes' }),
        ),
      ),
    ),
  );
});

test('a warm notes view preserves space filtering, empty states, row identity and edit cancellation without network', async () => {
  const client = Define.clientOf([accessClient, notesClient]);
  const pool = Pool.createPool(
    client.commands,
    {
      records: client.contracts.flatMap((contract) => contract.records),
      commands: client.contracts.flatMap((contract) => contract.commands),
    },
    { stamps: PoolState.testStamps() },
  );
  const at = '2026-10-28T12:00:00.000Z';
  const note = { id: 'n1', spaceId: 'general', title: 'Warm note', createdAt: at, updatedAt: at };
  pool.load(
    PoolState.poolState({
      lastSyncId: 1,
      tables: {
        Note: [
          note,
          { ...note, id: 'n2', title: 'Second', createdAt: '2026-10-28T11:00:00.000Z' },
          { ...note, id: 'other', spaceId: 'design', title: 'Other space' },
        ],
      },
      groups: ['space:general', 'space:design'],
    }),
  );
  await withoutNetwork(() =>
    Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const play = yield* HtmlPlay.make(NotesScreen, { spaceId: 'general' });
          const title = HtmlLocator.role('textbox', { name: 'Note title' });
          expect(play.root.all(title).map((node) => node.props?.['value'])).toEqual([
            'Warm note',
            'Second',
          ]);
          const second = play.root.all(title)[1];
          pool.run(Notes.renameNote, { id: 'n1', title: 'Renamed' });
          yield* TestHost.settle;
          expect(play.root.all(title)[1]).toBe(second);
          const editing = fieldWithValue('Renamed');
          const editor = play.root.get(editing);
          yield* play.type(editing, 'Unsaved draft');
          pool.run(Notes.renameNote, { id: 'n1', title: 'Incoming rename' });
          yield* TestHost.settle;
          const dirty = fieldWithValue('Unsaved draft');
          expect(play.root.get(dirty)).toBe(editor);
          yield* play.fire(dirty, 'keydown', { key: 'Escape' });
          yield* play.expect(fieldWithValue('Incoming rename')).toExist();

          pool.run(Notes.createNote, {
            id: 'new',
            spaceId: 'general',
            title: 'Newest',
            at: '2026-10-28T13:00:00.000Z',
          });
          yield* TestHost.settle;
          expect(play.root.all(title).map((node) => node.props?.['value'])).toEqual([
            'Newest',
            'Incoming rename',
            'Second',
          ]);
          const newest = fieldWithValue('Newest');
          const before = pool.queue().length;
          const blursBefore = blurCalls.length;
          yield* play.type(newest, 'Discard this');
          yield* play.fire(fieldWithValue('Discard this'), 'keydown', { key: 'Escape' });
          yield* play.expect(newest).toHaveValue('Newest');
          expect(pool.queue().length).toBe(before);
          expect(blurCalls.length).toBe(blursBefore + 1);
          yield* play.click(HtmlLocator.role('button', { name: 'New space' }));
          yield* play.expect(HtmlLocator.role('textbox', { name: 'Space name' })).toExist();
          pool.load(
            PoolState.poolState({
              lastSyncId: 2,
              tables: {
                Note: globalThis.Array.from({ length: 2000 }, (_, index) => ({
                  ...note,
                  id: `large-${index}`,
                  title: `Row ${index}`,
                })),
              },
              groups: ['space:general'],
            }),
          );
          yield* TestHost.settle;
          expect(play.root.all(title).length).toBeGreaterThan(0);
          expect(play.root.all(title).length).toBeLessThanOrEqual(10);
        }),
      ).pipe(
        Effect.provide(
          Layer.mergeAll(
            TestHost.layer(),
            htmlHost,
            Client.ClientSync.layer(pool),
            Router.memory({ routes, url: '/notes' }),
          ),
        ),
      ),
    ),
  );
});

test('each space row opens its space and names it in its Join or Leave button', async () => {
  const client = Define.clientOf([accessClient, notesClient]);
  const pool = Pool.createPool(
    client.commands,
    {
      records: client.contracts.flatMap((contract) => contract.records),
      commands: client.contracts.flatMap((contract) => contract.commands),
    },
    { stamps: PoolState.testStamps() },
  );
  const at = '2026-10-28T12:00:00.000Z';
  pool.load(
    PoolState.poolState({
      lastSyncId: 1,
      tables: {
        Space: [
          { id: 'design', name: 'Design', createdAt: at, updatedAt: at },
          { id: 'ops', name: 'Ops', createdAt: at, updatedAt: at },
        ],
        Membership: [{ id: 'design:u', spaceId: 'design', userId: 'u', joinedAt: at }],
      },
      groups: ['space:general'],
    }),
  );
  await withoutNetwork(() =>
    Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const play = yield* HtmlPlay.make(NotesScreen, { spaceId: 'design' });
          const spaces = HtmlLocator.role('navigation', { name: 'Spaces' });
          yield* play.expect(spaces).toExist();
          // Each space is a link to its notes, so a modified click opens it in a new tab.
          const design = HtmlLocator.role('link', { name: 'Design' });
          expect(play.root.get(design).attrs?.['aria-current']).toBe('page');
          expect(play.root.get(design).attrs?.['href']).toBe(Gate.notesHref('design'));
          const general = HtmlLocator.role('link', { name: 'General' });
          expect(play.root.get(general).attrs?.['aria-current']).toBeUndefined();
          expect(play.root.get(general).attrs?.['href']).toBe(Gate.notesHref('general'));
          yield* play.expect(HtmlLocator.role('button', { name: 'Leave Design' })).toExist();
          yield* play.expect(HtmlLocator.role('button', { name: 'Join Ops' })).toExist();
          expect(play.root.all(HtmlLocator.role('button', { name: 'Open' }))).toHaveLength(0);
        }),
      ).pipe(
        Effect.provide(
          Layer.mergeAll(
            TestHost.layer(),
            htmlHost,
            Client.ClientSync.layer(pool),
            Router.memory({ routes, url: '/notes' }),
          ),
        ),
      ),
    ),
  );
});
