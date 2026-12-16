import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockGoalTracker } from '@/src/gallery-block-goal-tracker';

const Inner = Native.component({
  name: 'NativeGoalTrackerInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockGoalTracker(h)['block-goal-tracker'](),
});

const Root = Native.component({
  name: 'NativeGoalTrackerTest',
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

test('native goal tracker steps quarters and saves a check-in', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Clinic growth goals');
      expect(play.root.text()).toContain('Q4 2026');

      yield* play.fire(labelled('Previous quarter'), 'press');
      expect(play.root.text()).toContain('Q3 2026');

      yield* play.fire(labelled('Next quarter'), 'press');
      expect(play.root.text()).toContain('Q4 2026');

      yield* play.fire(labelled('Bring no-shows under five percent,'), 'press');
      yield* play.fire(labelled('Check in on Visits missed without notice'), 'press');
      yield* play.fire(labelled('New value for Visits missed without notice'), 'input', {
        value: '5.5',
      });
      yield* play.fire(labelled('Note for the team'), 'input', { value: 'Reminders helped' });
      yield* play.fire(labelled('Save check-in'), 'press');

      expect(play.root.text()).toContain('5.5% of 4.9%');
      expect(play.root.text()).toContain('Last check-in: Reminders helped');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
