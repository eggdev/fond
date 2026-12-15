import { Effect } from 'effect';
import { Play } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockCohortRetention } from '@/src/gallery-block-cohort-retention';
import { first, galleryRoot, labelled, runNative, wait } from '@/src/gallery-block-testing';

const Root = galleryRoot('NativeCohortRetentionTest', (h) =>
  galleryBlockCohortRetention(h)['block-cohort-retention'](),
);

test('native cohort retention loads a segment, inspects a cell and opens curves', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Clinic retention');
      expect(play.root.text()).toContain('80.9%');

      yield* play.fire(first(labelled('Self-serve')), 'press');
      yield* wait(700);
      expect(play.root.text()).toContain('77.3%');

      yield* play.fire(first(labelled(/^Feb 2026 signups, month 0/u)), 'press');
      expect(play.root.text()).toContain('64 of 64 clinics');

      yield* play.fire(first(labelled('Curves')), 'press');
      yield* play.fire(first(labelled('Inspect Jun 2026')), 'press');
      expect(play.root.text()).toContain('Jun 2026 signups');
    }),
  ));

test('native cohort retention shows loading, an error that retries and an empty state', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.all(labelled('Loading')).length).toBe(1);
      expect(play.root.text()).toContain('Could not load the signups. Try again.');
      expect(play.root.text()).toContain('No signups yet');

      yield* play.fire(labelled('Retry'), 'press');
      yield* wait(700);
      expect(play.root.all(labelled(/^Feb 2026 signups, month 0/u)).length).toBe(2);
    }),
  ));
