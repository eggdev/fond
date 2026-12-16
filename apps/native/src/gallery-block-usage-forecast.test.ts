import { Effect } from 'effect';
import { Play } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { first, galleryRoot, labelled, runNative, wait } from '@/src/gallery-block-testing';
import { galleryBlockUsageForecast } from '@/src/gallery-block-usage-forecast';

const Root = galleryRoot('NativeUsageForecastTest', (h) =>
  galleryBlockUsageForecast(h)['block-usage-forecast'](),
);

test('native usage forecast switches meters and saves a budget', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Usage this billing period');
      expect(play.root.text()).toContain('Text reminders reach the budget on Nov 6.');
      expect(play.root.text()).toContain('Budget 8,000');

      yield* play.fire(first(labelled('Increase budget')), 'press');
      expect(play.root.text()).toContain('Budget 8,250 · Saving');
      yield* play.fire(first(labelled('Video')), 'press');
      expect(play.root.text()).not.toContain('Saving');
      yield* play.fire(first(labelled('Reminders')), 'press');
      expect(play.root.text()).toContain('Budget 8,250 · Saving');
      yield* wait(600);
      expect(play.root.text()).not.toContain('Saving');

      yield* play.fire(first(labelled('Video')), 'press');
      expect(play.root.text()).toContain('Video visits stay under the budget this period.');
      expect(play.root.text()).toContain('None expected');
    }),
  ));

test('native usage forecast shows loading, an error that retries and an empty state', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.all(labelled('Loading')).length).toBe(1);
      expect(play.root.text()).toContain(
        'Could not save the Reminders budget. It is still 8,000. Try again.',
      );
      // The failed budget's control says why when a screen reader focuses it.
      expect(
        play.root
          .all(labelled('Budget'))
          .map((node) => node.props?.['accessibilityHint'])
          .filter(Boolean),
      ).toEqual(['Could not save the Reminders budget. It is still 8,000. Try again.']);
      expect(play.root.text()).toContain(
        'Could not load usage. Usage is still counted. Try again.',
      );
      expect(play.root.text()).toContain('Nothing metered yet');

      yield* play.fire(labelled('Retry'), 'press');
      yield* wait(700);
      expect(play.root.all(labelled('Increase budget')).length).toBe(3);
    }),
  ));
