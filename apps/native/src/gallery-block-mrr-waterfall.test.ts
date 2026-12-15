import { Effect } from 'effect';
import { Play } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockMrrWaterfall } from '@/src/gallery-block-mrr-waterfall';
import { first, galleryRoot, labelled, runNative, wait } from '@/src/gallery-block-testing';

const Root = galleryRoot('NativeMrrWaterfallTest', (h) =>
  galleryBlockMrrWaterfall(h)['block-mrr-waterfall'](),
);

test('native mrr waterfall picks a bar, loads a period, and switches unit', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Revenue bridge');
      expect(play.root.text()).toContain('Recurring revenue, September 2026');
      expect(play.root.text()).toContain('Calder Physio');

      yield* play.fire(first(labelled(/^Upgrades: /u)), 'press');
      expect(play.root.text()).toContain('Accounts that upgraded');
      expect(play.root.text()).toContain('Hollin Dental');

      yield* play.fire(first(labelled('Q3')), 'press');
      expect(play.root.text()).toContain('Recurring revenue, the third quarter of 2026');
      yield* wait(700);
      yield* play.fire(first(labelled('Percent')), 'press');
      expect(play.root.text()).toContain('%');
    }),
  ));

test('native mrr waterfall shows loading, an error that retries and an empty state', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.all(labelled('Loading')).length).toBe(1);
      expect(play.root.text()).toContain('Could not load the revenue. Try again.');
      expect(play.root.text()).toContain('No revenue yet');

      yield* play.fire(labelled('Retry'), 'press');
      yield* wait(700);
      expect(play.root.all(labelled(/^Upgrades: /u)).length).toBe(2);
    }),
  ));
