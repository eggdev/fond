import { Effect } from 'effect';
import { Locator, Play } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockMetricExplorer } from '@/src/gallery-block-metric-explorer';
import { first, galleryRoot, labelled, runNative, wait } from '@/src/gallery-block-testing';

const Root = galleryRoot('NativeMetricExplorerTest', (h) =>
  galleryBlockMetricExplorer(h)['block-metric-explorer'](),
);

const starting = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']).startsWith(label)),
  );

test('native metric explorer switches metric, pins week on chart tap, and clears pin', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Compare two weeks');
      expect(play.root.text()).toContain('Bookings by week');

      yield* play.fire(first(labelled('No-shows')), 'press');
      expect(play.root.text()).toContain('No-shows by week');

      yield* play.fire(starting('No-shows by week chart'), 'pointerDown', { offsetX: 80 });
      expect(play.root.text()).toContain('Clear pin');

      yield* play.fire(labelled('Clear pin'), 'press');
      expect(play.root.text()).not.toContain('Clear pin');
    }),
  ));

test('native metric explorer shows loading, an error that retries and an empty state', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.all(labelled('Loading')).length).toBe(1);
      expect(play.root.text()).toContain('Could not load the weeks. Try again.');
      expect(play.root.text()).toContain('No weeks yet');

      yield* play.fire(labelled('Retry'), 'press');
      yield* wait(700);
      expect(play.root.all(labelled('Bookings by week chart')).length).toBe(2);
    }),
  ));
