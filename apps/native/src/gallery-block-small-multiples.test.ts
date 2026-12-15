import { Effect } from 'effect';
import { Play } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockSmallMultiples } from '@/src/gallery-block-small-multiples';
import { first, galleryRoot, labelled, runNative, wait } from '@/src/gallery-block-testing';

const Root = galleryRoot('NativeSmallMultiplesTest', (h) =>
  galleryBlockSmallMultiples(h)['block-small-multiples'](),
);

test('native small multiples switches scale and steps the week crosshair', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Bookings by clinic');
      expect(play.root.text()).toContain('Latest week Oct 26');

      yield* play.fire(first(labelled('Shared scale')), 'press');
      expect(play.root.text()).toContain('594');

      yield* play.fire(first(labelled('Previous week')), 'press');
      expect(play.root.text()).toContain('Week of Oct 19');
    }),
  ));

test('native small multiples shows loading, an error that retries and an empty state', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.all(labelled('Loading')).length).toBe(1);
      expect(play.root.text()).toContain('Could not load the bookings. Try again.');
      expect(play.root.text()).toContain('No bookings yet');

      yield* play.fire(labelled('Retry'), 'press');
      yield* wait(700);
      expect(play.root.all(labelled('Previous week')).length).toBe(2);
    }),
  ));
