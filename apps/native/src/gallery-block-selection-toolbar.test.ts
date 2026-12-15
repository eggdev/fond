import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockSelectionToolbar } from '@/src/gallery-block-selection-toolbar';

const Inner = Native.component({
  name: 'NativeSelectionToolbarInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSelectionToolbar(h)['block-selection-toolbar'](),
});

const Root = Native.component({
  name: 'NativeSelectionToolbarTest',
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

test('native selection toolbar archives with undo and clears selection', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Waiting list');
      expect(play.root.text()).toContain('8 requests for an earlier slot');
      expect(play.root.text()).toContain('2 of 8');

      yield* play.fire(labelled('Archive'), 'press');
      expect(play.root.text()).toContain('6 requests for an earlier slot');
      expect(play.root.text()).toContain('2 requests archived');

      yield* play.fire(labelled('Undo'), 'press');
      expect(play.root.text()).toContain('8 requests for an earlier slot');

      yield* play.fire(labelled('Amara Okafor'), 'press');
      yield* play.fire(labelled('Clear selection'), 'press');
      expect(play.root.text()).toContain('Select all');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
