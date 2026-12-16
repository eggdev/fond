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

const button = (name: string) => HtmlLocator.role('button', { name });
const row = (title: string) => HtmlLocator.role('button', { name: new RegExp(`^${title}`, 'u') });
const title = Locator.make('Note title', (root) =>
  Locator.elements(root).filter((node) => node.tag === 'textarea'),
);
const search = HtmlLocator.role('textbox', { name: 'Search notes' });
const rows = Locator.make('Note rows', (root) =>
  Locator.elements(root).filter((node) => node.attrs?.['class'] === 'workspace-open'),
);
const unsupported = () => {
  throw new Error('Unexpected HTML host operation');
};
const htmlHost = Layer.succeed(Html.Host, {
  blur: unsupported,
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
        // The search button shares the phone bar with Sign up. Adding it after
        // the first snapshot would move the link under an arriving tap.
        yield* play.expect(Locator.text('Loading notes…')).toExist();
        yield* play.expect(button('Search notes')).toExist();
        yield* play.click(button('Search notes'));
        yield* play.type(search, 'Pier');
        pool.applyGroups(['space:general'], []);
        yield* TestHost.settle;
        yield* play.expect(search).toHaveValue('Pier');
        yield* play.click(button('Cancel search'));
        yield* play.expect(Locator.text('No notes yet')).toExist();
        yield* play.click(button('New note'));
        yield* play.type(title, '   ');
        expect(play.root.get(button('Save note')).attrs?.['disabled']).toBeDefined();
        expect(pool.queue()).toHaveLength(0);
        yield* play.type(title, 'Draft');
        yield* play.click(button('Save note'));
        yield* play.expect(Locator.text('Keep this tab open', { exact: true })).toExist();
        yield* play.click(row('Draft'));
        yield* play.click(button('Edit'));
        yield* play.expect(title).toHaveValue('Draft');
        yield* play.type(title, 'Renamed');
        yield* play.click(button('Save note'));
        yield* play.expect(row('Renamed')).toExist();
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
          yield* play.expect(row('Warm note')).toExist();
          expect(play.root.all(row('Other space'))).toHaveLength(0);
          const second = play.root.get(row('Second'));
          pool.run(Notes.renameNote, { id: 'n1', title: 'Renamed' });
          yield* TestHost.settle;
          expect(play.root.get(row('Second'))).toBe(second);

          yield* play.type(search, 'Renamed');
          expect(play.root.all(row('Second'))).toHaveLength(0);
          yield* play.click(row('Renamed'));
          yield* play.click(button('Edit'));
          const editor = play.root.get(title);
          yield* play.type(title, 'Unsaved draft');
          pool.run(Notes.renameNote, { id: 'n1', title: 'Incoming rename' });
          yield* TestHost.settle;
          expect(play.root.get(title)).toBe(editor);
          yield* play.expect(title).toHaveValue('Unsaved draft');
          const before = pool.queue().length;
          yield* play.click(button('Cancel'));
          yield* play.click(button('Keep editing'));
          yield* play.expect(title).toHaveValue('Unsaved draft');
          yield* play.click(button('Cancel'));
          yield* play.click(button('Discard changes'));
          yield* play.click(button('Close note'));
          expect(pool.queue()).toHaveLength(before);
          yield* play.expect(search).toHaveValue('Renamed');
          yield* play.expect(Locator.text('No matching notes')).toExist();
          yield* play.click(button('Show all notes'));
          yield* play.click(button('More for Incoming rename'));
          yield* play.click(button('Delete note'));
          yield* play.click(button('Cancel'));
          expect(pool.queue()).toHaveLength(before);
          yield* play.click(button('More for Incoming rename'));
          yield* play.click(button('Delete note'));
          yield* play.click(button('Delete note'));
          expect(pool.get(Notes.noteRecord, 'n1')).toBeUndefined();
          yield* play.expect(row('Second')).toExist();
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
          expect(play.root.all(rows)).toHaveLength(12);
          const firstRow = () => {
            const node = play.root.all(rows)[0];
            return node && HtmlLocator.nameOf(node, node);
          };
          const first = firstRow();
          expect(first).toContain('Row ');
          yield* play.click(button('Next page'));
          expect(play.root.all(rows)).toHaveLength(12);
          expect(firstRow()).not.toBe(first);
          yield* play.click(button('Previous page'));
          expect(firstRow()).toBe(first);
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
      groups: ['space:general', 'space:design'],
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
          yield* play.click(button('Spaces'));
          yield* play.click(button('New space'));
          yield* play.expect(HtmlLocator.role('textbox', { name: 'Space name' })).toExist();
          yield* play.click(button('Cancel'));
          yield* play.expect(button('Leave Design')).toExist();
          yield* play.expect(HtmlLocator.role('button', { name: 'Join Ops' })).toExist();
          expect(play.root.all(HtmlLocator.role('link', { name: 'Ops' }))).toHaveLength(0);
          yield* play.click(design);
          yield* play.expect(button('New note')).toExist();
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
