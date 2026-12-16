import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockWeekCalendar } from '@/src/gallery-block-week-calendar';

const Inner = Native.component({
  name: 'NativeWeekCalendarInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockWeekCalendar(h)['block-week-calendar'](),
});

const Root = Native.component({
  name: 'NativeWeekCalendarTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const exactLabel = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => n.props?.['accessibilityLabel'] === label),
  );

test('native week calendar switches views, navigates dates and saves a new event', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Harbour Street clinic');
      expect(play.root.text()).toContain('Nov 9 to Nov 15, 2026');
      expect(play.root.text()).toContain('Back pain, A. Nowak');

      yield* play.fire(exactLabel('Next range'), 'press');
      expect(play.root.text()).toContain('Nov 16 to Nov 22, 2026');
      yield* play.fire(exactLabel('Today'), 'press');
      expect(play.root.text()).toContain('Nov 9 to Nov 15, 2026');

      yield* play.fire(exactLabel('Agenda'), 'press');
      expect(play.root.text()).toContain('Nothing booked');
      yield* play.fire(exactLabel('Week'), 'press');

      yield* play.fire(exactLabel('New event'), 'press');
      yield* play.fire(exactLabel('Event title'), 'input', { value: 'Wrist check, E. Park' });
      yield* play.fire(exactLabel('Save'), 'press');
      expect(play.root.text()).toContain('Wrist check, E. Park');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
