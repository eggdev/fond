import { Effect } from 'effect';
import { Play } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockConnectedScatter } from '@/src/gallery-block-connected-scatter';
import { first, galleryRoot, labelled, runNative, wait } from '@/src/gallery-block-testing';

const Root = galleryRoot('NativeConnectedScatterTest', (h) =>
  galleryBlockConnectedScatter(h)['block-connected-scatter'](),
);

test('native connected scatter switches channels and plays through the months', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Cost of new clinics');
      expect(play.root.text()).toContain('Oct 2026');
      expect(play.root.text()).toContain('Out of target');

      yield* play.fire(first(labelled('Referrals')), 'press');
      expect(play.root.text()).toContain('In target');
      expect(play.root.text()).toContain('$770');

      yield* play.fire(labelled('Play'), 'press');
      expect(play.root.text()).toContain('Nov 2025');
      expect(play.root.text()).toContain('Pause');
      yield* wait(700);
      expect(play.root.text()).toContain('Dec 2025');
    }),
  ));

test('native connected scatter shows loading, an error that retries and an empty state', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.all(labelled('Loading')).length).toBe(1);
      expect(play.root.text()).toContain('Could not load the clinics. Try again.');
      expect(play.root.text()).toContain('No clinics won yet');
      const latestOnce = play.root.text().split('Oct 2026').length - 1;
      expect(latestOnce).toBeGreaterThan(0);

      yield* play.fire(labelled('Retry'), 'press');
      yield* wait(700);
      expect(play.root.all(labelled('Play')).length).toBe(2);
      // The card that mounted with no channels opens on the latest month once they arrive.
      expect(play.root.text().split('Oct 2026').length - 1).toBe(latestOnce * 2);
    }),
  ));
