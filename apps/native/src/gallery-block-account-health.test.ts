import { Effect } from 'effect';
import { Play } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockAccountHealth } from '@/src/gallery-block-account-health';
import { first, galleryRoot, labelled, runNative, wait } from '@/src/gallery-block-testing';

const Root = galleryRoot('NativeAccountHealthTest', (h) =>
  galleryBlockAccountHealth(h)['block-account-health'](),
);

test('native account health asks for a period, writes a summary and files a task', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Calder and Wren Physiotherapy');
      expect(play.root.text()).toContain('Renews Dec 12, 42 days left');
      expect(play.root.all(labelled('Bookings made, 395 a week, Down 12.6%, At risk')).length).toBe(
        1,
      );

      yield* play.fire(first(labelled('90 days')), 'press');
      yield* wait(700);
      expect(play.root.all(labelled('Bookings made, 395 a week, Down 26.2%, At risk')).length).toBe(
        1,
      );
      expect(play.root.all(labelled('Watch. Down 9 points over 90 days.')).length).toBe(1);

      yield* play.fire(labelled('Write again'), 'press');
      expect(play.root.all(labelled('Writing a new summary')).length).toBe(1);
      yield* wait(1100);
      expect(play.root.text()).toContain('Staff sign-ins are down 26.3%');

      yield* play.fire(labelled('Add to my tasks'), 'press');
      expect(play.root.get(labelled('Adding to my tasks')).props?.['accessibilityState']).toEqual({
        disabled: true,
        busy: true,
      });
      yield* wait(700);
      // The CRM turns the first save down: the card says so and the button offers it again.
      expect(play.root.text()).toContain('Could not add the task. Try again.');
      yield* play.fire(labelled('Add to my tasks'), 'press');
      yield* wait(700);
      expect(play.root.text()).toContain('Added to my tasks');
      expect(play.root.text()).not.toContain('Could not add the task');
    }),
  ));

test('native account health shows loading, an error that retries and an empty state', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.all(labelled('Loading')).length).toBe(1);
      expect(play.root.text()).toContain('Could not load the signals. Try again.');
      expect(play.root.text()).toContain('No signals yet');

      yield* play.fire(labelled('Retry'), 'press');
      yield* wait(700);
      expect(play.root.all(labelled('Signals')).length).toBe(2);
    }),
  ));
