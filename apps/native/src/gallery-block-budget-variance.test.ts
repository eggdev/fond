import { Effect } from 'effect';
import { Play } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockBudgetVariance } from '@/src/gallery-block-budget-variance';
import { first, galleryRoot, labelled, runNative, wait } from '@/src/gallery-block-testing';

const Root = galleryRoot('NativeBudgetVarianceTest', (h) =>
  galleryBlockBudgetVariance(h)['block-budget-variance'](),
);

test('native budget variance opens one team at a time', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Fernhill operating spend, October 2026');
      expect(play.root.text()).toContain('Cloud hosting');
      expect(play.root.text()).not.toContain('Paid search');

      yield* play.fire(first(labelled(/^Growth, /u)), 'press');
      expect(play.root.text()).toContain('Paid search');
      expect(play.root.text()).not.toContain('Cloud hosting');

      yield* play.fire(first(labelled(/^Growth, /u)), 'press');
      expect(play.root.text()).not.toContain('Paid search');
    }),
  ));

test('native budget variance asks for a period, loads, then shows its figures', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('$93.4K of $101.0K');

      yield* play.fire(first(labelled('Quarter')), 'press');
      expect(play.root.text()).toContain('July to October 2026');
      expect(play.root.text()).not.toContain('$93.4K of $101.0K');

      yield* wait(700);
      expect(play.root.text()).toContain('$394.5K of $404.0K');
    }),
  ));

test('native budget variance shows loading, an error that retries, and an empty state', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.all(labelled('Loading')).length).toBe(1);
      expect(play.root.text()).toContain('Could not load the spend. Try again.');
      expect(play.root.text()).toContain('No budgets yet');

      yield* play.fire(labelled('Retry'), 'press');
      expect(play.root.text()).not.toContain('Could not load the spend');
      yield* wait(700);
      expect(play.root.all(labelled(/^Growth, /u)).length).toBe(2);
    }),
  ));
