import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockKanbanBoard } from '@/src/gallery-block-kanban-board';

const Inner = Native.component({
  name: 'NativeKanbanBoardInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockKanbanBoard(h)['block-kanban-board'](),
});

const Root = Native.component({
  name: 'NativeKanbanBoardTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']).startsWith(label)),
  );

test('native kanban board switches modes and adds a card', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Clinic app board');
      expect(play.root.text()).toContain('Patients can cancel from the reminder text');

      yield* play.fire(labelled('Swimlanes'), 'press');
      expect(play.root.text()).toContain('Urgent');
      expect(play.root.text()).toContain('Everything else');

      yield* play.fire(labelled('Add to To do'), 'press');
      yield* play.fire(labelled('New card title'), 'input', { value: 'Send intake SMS' });
      yield* play.fire(labelled('Add card'), 'press');
      expect(play.root.text()).toContain('Send intake SMS');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
