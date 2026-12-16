import { Effect } from 'effect';
import { Play } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockKpiDrilldown } from '@/src/gallery-block-kpi-drilldown';
import { first, galleryRoot, labelled, runNative, wait } from '@/src/gallery-block-testing';

const Root = galleryRoot('NativeKpiDrilldownTest', (h) =>
  galleryBlockKpiDrilldown(h)['block-kpi-drilldown'](),
);

test('native kpi drilldown opens a metric detail view and closes it', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Clinic activity');
      expect(play.root.text()).toContain('5,455');

      yield* play.fire(first(labelled(/^Bookings: /u)), 'press');
      expect(play.root.text()).toContain('By clinic');
      expect(play.root.text()).toContain('Harbour Street');
      expect(play.root.text()).toContain('All clinics');

      yield* play.fire(labelled('Close'), 'press');
      expect(play.root.text()).not.toContain('By clinic');
    }),
  ));

test('native kpi drilldown asks for a range, loads, then shows it', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(first(labelled('7 days')), 'press');
      expect(play.root.text()).toContain('Oct 25 to Oct 31');
      expect(play.root.text()).not.toContain('5,455');

      yield* wait(700);
      expect(play.root.all(labelled(/^Bookings: /u)).length).toBe(1);
    }),
  ));

test('native kpi drilldown shows loading, an error that retries, and an empty state', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.all(labelled('Loading')).length).toBe(1);
      expect(play.root.text()).toContain('The diary did not answer. Try again in a moment.');
      expect(play.root.text()).toContain('No activity yet');

      yield* play.fire(labelled('Retry'), 'press');
      yield* wait(700);
      expect(play.root.all(labelled(/^Bookings: /u)).length).toBe(2);
    }),
  ));
