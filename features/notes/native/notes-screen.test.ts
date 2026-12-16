import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NotesScreen } from '@features/notes/native/notes-screen';
import { accessClient } from '@repo/access/runtime/client';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as Notes from '@repo/notes/contract/notes';
import { notesClient } from '@repo/notes/runtime/client';
import * as Define from '@repo/sync/contract/define';
import * as Pool from '@repo/sync/runtime/pool';
import * as PoolState from '@repo/sync/testing/pool-state';
import * as Client from '@repo/sync/ui/client';
import { Effect, Layer, Schema } from 'effect';
import { Route, Router } from 'effect/ui';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

const field = (label: string): Locator.Locator =>
  Locator.make(`field ${label}`, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );
const sheet = Locator.make('note sheet', (root) =>
  Locator.elements(root).filter((node) => node.tag === 'modal'),
);
const rows = Locator.make('rendered notes', (root) =>
  Locator.elements(root).filter((node) =>
    String(node.props?.['accessibilityLabel']).startsWith('Row '),
  ),
);

const routes = Route.union({ Notes: Route.make('/notes') });
const Root = Native.component({
  name: 'NativeNotesTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    Theme.NativeThemeProvider(h, { view: () => NotesScreen(h, { props: { spaceId: 'general' } }) }),
});

test.each(['ios', 'android'] as const)(
  '%s keeps notes, drafts and list position through native navigation',
  async (platform) => {
    const client = Define.clientOf([accessClient, notesClient]);
    const pool = Pool.createPool(
      client.commands,
      {
        records: client.contracts.flatMap((contract) => contract.records),
        commands: client.contracts.flatMap((contract) => contract.commands),
      },
      { stamps: PoolState.testStamps() },
    );
    pool.load(PoolState.poolState({ lastSyncId: 1, tables: {}, groups: ['space:general'] }));
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const device = yield* TestDevice.TestDevice;
          const play = yield* Play.make(Root, {});
          const press = (label: string) => play.fire(field(label), 'press', {});
          const title = field('Note title');
          yield* play.expect(Locator.text('No notes yet')).toExist();
          yield* press('New note');
          // On iOS an identical label and placeholder are spoken together as “Note title Note title”.
          expect(play.root.get(title).props?.['placeholder']).toBeUndefined();
          expect(play.root.get(field('Save note')).props?.['accessibilityState']).toMatchObject({
            disabled: true,
          });
          yield* play.fire(title, 'input', { value: 'Draft' });
          yield* press('Save note');
          yield* play.expect(Locator.text('Keep the app open', { exact: true })).toExist();
          yield* press('Draft');
          expect(play.root.get(sheet).props).toMatchObject({
            presentationStyle: 'formSheet',
            allowSwipeDismissal: true,
          });
          yield* play.fire(sheet, 'requestClose', {});
          yield* play.expect(sheet).toBeAbsent();
          yield* press('Draft');
          yield* press('Edit');
          yield* play.fire(title, 'input', { value: 'Renamed' });
          yield* press('Save note');
          expect(pool.ids(Notes.noteRecord)).toHaveLength(1);
          const id = pool.ids(Notes.noteRecord)[0];
          if (id === undefined) {
            throw new Error('The note was not created.');
          }
          expect(pool.get(Notes.noteRecord, id)?.title).toBe('Renamed');

          yield* press('Search notes');
          yield* play.fire(field('Search notes'), 'input', { value: 'remote' });
          yield* play.expect(Locator.text('No matching notes')).toExist();
          yield* press('Clear search');
          yield* press('Edit Renamed');
          const editor = play.root.get(title);
          pool.run(Notes.renameNote, { id, title: 'Remote pristine' });
          yield* TestHost.settle;
          expect(play.root.get(title).props?.['value']).toBe('Remote pristine');
          yield* play.fire(title, 'input', { value: 'Unsaved draft' });
          pool.run(Notes.renameNote, { id, title: 'Remote dirty' });
          yield* TestHost.settle;
          expect(play.root.get(title)).toBe(editor);
          expect(play.root.get(title).props?.['value']).toBe('Unsaved draft');
          device.setColorScheme('dark');
          yield* TestHost.settle;
          const input = play.root.get(title);
          expect(input.props?.['color']).toBe(NativeTokens.nativeTokens.dark.fg);
          const saved = pool.get(Notes.noteRecord, id);
          yield* play
            .expect(
              Locator.text(
                'This note changed on another device. Saving replaces its current title.',
              ),
            )
            .toExist();
          expect(play.root.get(sheet).props?.['allowSwipeDismissal']).toBe(false);
          yield* play.fire(sheet, 'requestClose', {});
          yield* press('Keep editing');
          expect(play.root.get(title).props?.['value']).toBe('Unsaved draft');
          yield* press('Cancel');
          yield* press('Discard changes');
          yield* play.fire(field('Search notes'), 'input', { value: 'remote' });
          yield* press('Remote dirty');
          yield* press('More');
          yield* press('Delete note');
          yield* press('Cancel');
          expect(pool.get(Notes.noteRecord, id)).toBe(saved);
          yield* press('Close note');
          expect(play.root.get(field('Search notes')).props?.['value']).toBe('remote');
          yield* press('More for Remote dirty');
          yield* press('Delete note');
          yield* press('Delete note');
          expect(pool.get(Notes.noteRecord, id)).toBeUndefined();
          yield* press('Cancel search');
          expect(play.root.all(title)).toHaveLength(0);

          pool.load(
            PoolState.poolState({
              lastSyncId: 2,
              tables: {
                Note: globalThis.Array.from({ length: 2000 }, (_, index) => ({
                  ...saved,
                  id: `large-${index}`,
                  title: `Row ${index}`,
                })),
              },
              groups: ['space:general'],
            }),
          );
          yield* TestHost.settle;
          expect(play.root.all(rows).length).toBeGreaterThan(0);
          expect(play.root.all(rows).length).toBeLessThanOrEqual(10);
          const first = String(play.root.all(rows)[0]?.props?.['accessibilityLabel']);
          const scroll: Locator.Locator = Locator.make('Notes viewport', (root) =>
            Locator.elements(root).filter((node) => node.tag === 'scroll'),
          );
          expect(play.root.get(scroll).props?.['maintainVisibleContentPosition']).toEqual({
            minIndexForVisible: 0,
            autoscrollToTopThreshold: 0,
          });
          const viewport = {
            x: 0,
            width: 400,
            height: 400,
            contentWidth: 400,
            contentHeight: 112_000,
          };
          yield* play.fire(scroll, 'scroll', { ...viewport, y: 56_000 });
          expect(play.root.all(field(first))).toHaveLength(0);
          const current = String(play.root.all(rows)[0]?.props?.['accessibilityLabel']);
          yield* press(current);
          yield* press('Close note');
          expect(play.root.all(field(current))).toHaveLength(1);
          yield* play.fire(scroll, 'scroll', { ...viewport, y: 0 });
          expect(play.root.all(field(first))).toHaveLength(1);
        }),
      ).pipe(
        Effect.provide(
          Layer.mergeAll(
            TestHost.layer(),
            TestDevice.layer(platform),
            Client.ClientSync.layer(pool),
            Router.memory({ routes, url: '/notes' }),
          ),
        ),
      ),
    );
  },
);
