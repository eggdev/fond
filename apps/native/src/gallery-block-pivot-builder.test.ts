import { Effect } from 'effect';
import { Play } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockPivotBuilder } from '@/src/gallery-block-pivot-builder';
import { galleryRoot, labelled, runNative, wait } from '@/src/gallery-block-testing';

const Root = galleryRoot('NativePivotBuilderTest', (h) =>
  galleryBlockPivotBuilder(h)['block-pivot-builder'](),
);

test('native pivot builder renders totals, folds rows, clears and restores', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Bookings pivot');
      expect(play.root.text()).toContain('5,398 bookings in total.');
      expect(play.root.text()).toContain('Harbour Street');

      yield* play.fire(labelled('Fold Harbour Street'), 'press');
      yield* play.fire(labelled('Unfold Harbour Street'), 'press');

      yield* play.fire(labelled('Clear the table'), 'press');
      expect(play.root.text()).toContain('Add a figure to Values to see totals.');
      // A cleared zone on native says how it stands, with no drag wording.
      expect(play.root.text()).toContain('No fields placed');
      expect(play.root.text()).not.toContain('Drop a field here');

      yield* play.fire(labelled('Restore the table'), 'press');
      expect(play.root.text()).toContain('5,398 bookings in total.');
    }),
  ));

test('native pivot builder shows loading, an error that retries and an empty state', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.all(labelled('Loading')).length).toBe(1);
      expect(play.root.text()).toContain('Could not load the bookings. Try again.');
      expect(play.root.text()).toContain('No bookings yet');

      yield* play.fire(labelled('Retry'), 'press');
      yield* wait(700);
      expect(play.root.all(labelled('Clear the table')).length).toBe(2);
    }),
  ));
