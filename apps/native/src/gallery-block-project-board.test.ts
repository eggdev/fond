import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockProjectBoard } from '@/src/gallery-block-project-board';

const Inner = Native.component({
  name: 'NativeProjectBoardInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockProjectBoard(h)['block-project-board'](),
});

const Root = Native.component({
  name: 'NativeProjectBoardTest',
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

test('native project board filters my work and adds a task', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Booking sprint 14');
      expect(play.root.text()).toContain('of 23 points done this sprint');

      yield* play.fire(labelled('My work'), 'press');
      expect(play.root.text()).not.toContain('Warn when two practitioners share a room');

      yield* play.fire(labelled('Add task'), 'press');
      yield* play.fire(labelled('New task title'), 'input', { value: 'Verify SMS template' });
      yield* play.fire(
        Locator.make('Add', (root) =>
          Locator.elements(root).filter((n) => n.props?.['accessibilityLabel'] === 'Add'),
        ),
        'press',
      );
      expect(play.root.text()).toContain('Verify SMS template');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
