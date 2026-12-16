import { Effect } from 'effect';
import { Play } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { first, galleryRoot, labelled, runNative, wait } from '@/src/gallery-block-testing';
import { galleryBlockUptimeStatus } from '@/src/gallery-block-uptime-status';

const Root = galleryRoot('NativeUptimeStatusTest', (h) =>
  galleryBlockUptimeStatus(h)['block-uptime-status'](),
);

test('native uptime status takes a simulated outage and opens incident details', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('All 5 services good');
      expect(play.root.text()).toContain('Booking page averaged');

      yield* play.fire(first(labelled('Simulate incident')), 'press');
      yield* wait(300);
      expect(play.root.text()).toContain('Reminders at risk');
      expect(play.root.text()).toContain('Simulated outage');

      yield* play.fire(first(labelled(/^Simulated outage/u)), 'press');
      expect(play.root.text()).toContain('This is a simulation. No clinic is affected.');
      expect(play.root.text()).toContain('Ongoing');

      yield* play.fire(first(labelled('All incidents')), 'press');
      expect(play.root.text()).toContain('Reminder texts sent late');

      yield* play.fire(first(labelled('End simulation')), 'press');
      yield* wait(300);
      expect(play.root.text()).toContain('All 5 services good');
    }),
  ));

test('native uptime status shows loading, an error that retries and an empty state', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.all(labelled('Loading')).length).toBe(1);
      expect(play.root.text()).toContain('Could not load the status. Try again.');
      expect(play.root.text()).toContain('No services yet');
      expect(play.root.text()).toContain('Service status');
      expect(play.root.text()).not.toContain('All 0 services good');

      yield* play.fire(labelled('Retry'), 'press');
      yield* wait(700);
      expect(play.root.all(labelled('Service shown in the response time chart')).length).toBe(2);
    }),
  ));
