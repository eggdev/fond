import { dashboardOptions } from '@repo/application/ui/gallery-metrics-dashboard';
import { blockMetricsDashboard } from '@repo/design-system/ui/native/block-metrics-dashboard';
import { Effect } from 'effect';
import { Play } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockMetricsDashboard } from '@/src/gallery-block-metrics-dashboard';
import { first, galleryRoot, labelled, runNative, wait } from '@/src/gallery-block-testing';

const Root = galleryRoot('NativeMetricsDashboardTest', (h) =>
  galleryBlockMetricsDashboard(h)['block-metrics-dashboard'](),
);

test('native metrics dashboard switches figure and loads a range', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Fernhill clinics');
      expect(play.root.text()).toContain('Bookings by day');
      expect(play.root.text()).toContain('Harbour Street');

      yield* play.fire(first(labelled(/^New patients: /u)), 'press');
      expect(play.root.text()).toContain('New patients by day');

      yield* play.fire(first(labelled('7 days')), 'press');
      expect(play.root.text()).not.toContain('New patients by day');
      yield* wait(700);
      expect(play.root.text()).toContain('Compare with the 7 days before');
    }),
  ));

test('native metrics dashboard shows loading, an error that retries and an empty state', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.all(labelled('Loading')).length).toBe(1);
      expect(play.root.text()).toContain('Could not load the figures. Try again.');
      expect(play.root.text()).toContain('No figures yet');

      yield* play.fire(labelled('Retry'), 'press');
      yield* wait(700);
      expect(play.root.all(labelled(/^Bookings: /u)).length).toBe(2);
    }),
  ));

const options = dashboardOptions('30');
const FirstPeriod = galleryRoot('NativeMetricsDashboardFirstPeriodTest', (h) =>
  blockMetricsDashboard(h, {
    key: 'first',
    ...options,
    metrics: options.metrics.map((m, i) => ({
      ...m,
      before: i === 0 ? [] : m.before.map(() => 0),
    })),
  }),
);

test('native metrics dashboard marks a figure with no period before as new, and one from zero as from 0', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(FirstPeriod, {});
      // The first figure has no period before; the others had one that summed to zero.
      expect(play.root.text()).toContain('New');
      expect(play.root.text()).toContain('from 0');
      expect(play.root.text()).not.toContain('0.0%');
    }),
  ));
