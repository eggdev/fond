import { Effect } from 'effect';
import { Play } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockJourneyFlow } from '@/src/gallery-block-journey-flow';
import { first, galleryRoot, labelled, runNative, wait } from '@/src/gallery-block-testing';

const Root = galleryRoot('NativeJourneyFlowTest', (h) =>
  galleryBlockJourneyFlow(h)['block-journey-flow'](),
);

test('native journey flow switches channels and traces a step', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Booking journey');
      expect(play.root.text()).toContain('8,000');
      expect(play.root.text()).toContain('3,030');
      expect(play.root.text()).toContain('Attendance rate');

      yield* play.fire(first(labelled('Search')), 'press');
      expect(play.root.text()).toContain('4,200');
      expect(play.root.text()).toContain('1,722');

      yield* play.fire(labelled(/^Visited:/u), 'press');
      expect(play.root.text()).toContain('Visited: 8,000 people from all channels.');
    }),
  ));

test('native journey flow shows loading, an error that retries and an empty state', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.all(labelled('Loading')).length).toBe(1);
      expect(play.root.text()).toContain('Could not load the visits. Try again.');
      expect(play.root.text()).toContain('No visits yet');

      yield* play.fire(labelled('Retry'), 'press');
      yield* wait(700);
      expect(play.root.all(labelled(/^Booking journey by channel\./u)).length).toBe(2);
    }),
  ));
