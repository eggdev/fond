import { Effect } from 'effect';
import { Play } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockRevenueGlobe } from '@/src/gallery-block-revenue-globe';
import { galleryRoot, labelled, runNative, wait } from '@/src/gallery-block-testing';

const Root = galleryRoot('NativeRevenueGlobeTest', (h) =>
  galleryBlockRevenueGlobe(h)['block-revenue-globe'](),
);

test('native revenue globe selects a city and replays the day', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Payments arriving in Larkfield');
      expect(play.root.text()).toContain('London has sent the most so far');

      yield* play.fire(labelled('London'), 'press');
      expect(play.root.text()).toContain('London selected.');

      yield* play.fire(labelled('Replay today'), 'press');
      expect(play.root.text()).toContain('$0 from 0 payments by 00:00');

      for (let i = 0; i < 35; i++) {
        yield* wait(50);
      }
      expect(play.root.text()).toContain('16:41');
    }),
  ));

test('native revenue globe shows loading, an error that retries and an empty state', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.all(labelled('Loading')).length).toBe(1);
      expect(play.root.text()).toContain('Could not load the payments. Try again.');
      expect(play.root.text()).toContain('No payments yet today');

      yield* play.fire(labelled('Retry'), 'press');
      yield* wait(700);
      expect(play.root.all(labelled('Replay today')).length).toBe(2);
    }),
  ));
