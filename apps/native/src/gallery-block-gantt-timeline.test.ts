import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockGanttTimeline } from '@/src/gallery-block-gantt-timeline';

const Inner = Native.component({
  name: 'NativeGanttTimelineInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockGanttTimeline(h)['block-gantt-timeline'](),
});

const Root = Native.component({
  name: 'NativeGanttTimelineTest',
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

test('native gantt timeline folds groups and switches zoom', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Evening hours launch');
      expect(play.root.text()).toContain('Patient demand survey');

      yield* play.fire(labelled('Research, 2 tasks, shown'), 'press');
      expect(play.root.text()).not.toContain('Patient demand survey');

      yield* play.fire(labelled('Research, 2 tasks, hidden'), 'press');
      expect(play.root.text()).toContain('Patient demand survey');

      yield* play.fire(labelled('Month'), 'press');
      expect(play.root.text()).toContain('October');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
