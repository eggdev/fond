import { Effect } from 'effect';
import { Play } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockRevenueExplorer } from '@/src/gallery-block-revenue-explorer';
import { first, galleryRoot, labelled, runNative, wait } from '@/src/gallery-block-testing';

const Root = galleryRoot('NativeRevenueExplorerTest', (h) =>
  galleryBlockRevenueExplorer(h)['block-revenue-explorer'](),
);

test('native revenue explorer switches range and toggles series', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Recurring revenue');
      expect(play.root.text()).toContain('Nov 2025 to Oct 2026, 12 months');

      yield* play.fire(first(labelled('6M')), 'press');
      expect(play.root.text()).toContain('May 2026 to Oct 2026, 6 months');

      yield* play.fire(labelled('Lost'), 'press');
      expect(play.root.get(labelled('Lost')).props?.['accessibilityState']).toEqual({
        selected: false,
      });
    }),
  ));

test('native revenue explorer shows loading, an error that retries and an empty state', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.all(labelled('Loading')).length).toBe(1);
      expect(play.root.text()).toContain('Could not load the revenue. Try again.');
      expect(play.root.text()).toContain('No revenue yet');

      yield* play.fire(labelled('Retry'), 'press');
      yield* wait(700);
      expect(play.root.all(labelled('Lost')).length).toBe(2);
    }),
  ));
