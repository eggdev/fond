import { Effect } from 'effect';
import { Play } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockHorizonChart } from '@/src/gallery-block-horizon-chart';
import { first, galleryRoot, labelled, runNative, wait } from '@/src/gallery-block-testing';

const Root = galleryRoot('NativeHorizonChartTest', (h) =>
  galleryBlockHorizonChart(h)['block-horizon-chart'](),
);

test('native horizon chart renders its series and switches band count', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Bookings by appointment type');
      expect(play.root.text()).toContain('Blood test');
      expect(play.root.text()).toContain('0%–20%');

      yield* play.fire(first(labelled('4')), 'press');
      expect(play.root.text()).toContain('0%–15%');
      expect(play.root.text()).toContain('45%+');
    }),
  ));

test('native horizon chart shows loading, an error that retries and an empty state', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.all(labelled('Loading')).length).toBe(1);
      expect(play.root.text()).toContain('Could not load the bookings. Try again.');
      expect(play.root.text()).toContain('No bookings yet');
      expect(play.root.all(labelled('Number of bands')).length).toBe(1);

      yield* play.fire(labelled('Retry'), 'press');
      yield* wait(700);
      expect(play.root.all(labelled('Number of bands')).length).toBe(2);
    }),
  ));
