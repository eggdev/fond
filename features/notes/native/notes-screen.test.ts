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
const valueField = (value: unknown): Locator.Locator =>
  Locator.make(`Note field ${String(value)}`, (root) =>
    field('Note title')
      .all(root)
      .filter((node) => node.props?.['value'] === value),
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

test('native controls create, read, edit and delete through the same pool', async () => {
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
        const device = yield* TestDevice.TestDevice;
        const play = yield* Play.make(Root, {});
        const newNote = field('New note');
        yield* play.fire(newNote, 'input', { value: 'Draft' });
        yield* play.fire(Locator.text('Add', { exact: true }), 'press', {});
        const title = field('Note title');
        yield* play.fire(title, 'input', { value: 'Renamed' });
        yield* play.fire(title, 'blur', {});
        expect(pool.ids(Notes.noteRecord)).toHaveLength(1);
        const id = pool.ids(Notes.noteRecord)[0];
        if (id === undefined) {
          throw new Error('The note was not created.');
        }
        expect(pool.get(Notes.noteRecord, id)?.title).toBe('Renamed');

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
        yield* play.fire(field('Delete note Remote dirty'), 'press', {});
        yield* TestHost.settle;
        expect(pool.get(Notes.noteRecord, id)).toBeUndefined();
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
        expect(play.root.all(title).length).toBeGreaterThan(0);
        expect(play.root.all(title).length).toBeLessThanOrEqual(10);
        const first = play.root.all(title)[0]?.props?.['value'];
        yield* play.fire(valueField(first), 'input', { value: 'Draft kept across scrolling' });
        const scroll: Locator.Locator = Locator.make('Notes viewport', (root) =>
          Locator.elements(root).filter((node) => node.tag === 'scroll'),
        );
        const viewport = {
          x: 0,
          width: 400,
          height: 400,
          contentWidth: 400,
          contentHeight: 112_000,
        };
        yield* play.fire(scroll, 'scroll', { ...viewport, y: 56_000 });
        expect(play.root.all(valueField('Draft kept across scrolling'))).toHaveLength(0);
        yield* play.fire(scroll, 'scroll', { ...viewport, y: 0 });
        expect(play.root.all(valueField('Draft kept across scrolling'))).toHaveLength(1);
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(
          TestHost.layer(),
          TestDevice.layer('ios'),
          Client.ClientSync.layer(pool),
          Router.memory({ routes, url: '/notes' }),
        ),
      ),
    ),
  );
});
