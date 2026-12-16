import { expect, test } from 'bun:test';

import * as GalleryUptimeStatus from '@repo/application/ui/gallery-uptime-status';
import { blockUptimeStatus } from '@repo/design-system/ui/web/block-uptime-status';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBlockUptimeStatus } from '@/src/gallery-block-uptime-status';

const Demo = Html.component({
  name: 'BlockUptimeStatusTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockUptimeStatus(h)['block-uptime-status'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const first = (locator: Locator.Locator) =>
  Locator.make(`first ${locator.description}`, (root) => locator.all(root).slice(0, 1));
const button = (name: string | RegExp) => first(HtmlLocator.role('button', { name }));
const wait = (ms: number) =>
  Effect.gen(function* () {
    yield* TestClock.adjust(`${ms} millis`);
    yield* TestHost.settle;
  });

test('web uptime status takes a simulated outage from its data and back', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('All 5 services good');
      expect(play.root.text()).toContain('Booking page averaged');

      yield* play.click(button('Simulate incident'));
      yield* wait(300);
      expect(play.root.text()).toContain('Reminders at risk');
      expect(play.root.text()).toContain('Simulated outage');
      expect(play.root.text()).toContain('Reminders averaged');
      expect(play.root.text()).toContain('99.89');

      yield* play.click(button(/Simulated outage/u));
      expect(play.root.text()).toContain('Ongoing');
      expect(play.root.text()).not.toContain('13:58');
      yield* play.click(button('All incidents'));

      yield* play.click(button('End simulation'));
      yield* wait(300);
      expect(play.root.text()).toContain('All 5 services good');
      expect(play.root.text()).not.toContain('Simulated outage');
    }),
  ));

test('web uptime status opens incident details, shows service in chart, and returns to list', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(button(/Reminder texts sent late/u));
      expect(play.root.text()).toContain(
        'Appointment reminders left the queue up to 47 minutes late.',
      );
      // Started and Resolved read the locale's clock, as the chart's times do.
      const clock = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });
      expect(play.root.text()).toContain(clock.format(new Date(2000, 0, 1, 7, 40)));
      expect(play.root.text()).toContain(clock.format(new Date(2000, 0, 1, 8, 27)));

      yield* play.click(button('Show Reminders in the chart'));
      expect(play.root.text()).toContain('Reminders averaged');

      yield* play.click(button('All incidents'));
      expect(play.root.text()).toContain('Booking page slow to load');
    }),
  ));

test('web uptime status shows loading, an error that retries and an empty state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Loading');
      expect(play.root.text()).toContain('Could not load the status. Try again.');
      expect(play.root.text()).toContain('No services yet');
      expect(play.root.text()).toContain('Service status');
      expect(play.root.text()).not.toContain('All 0 services good');

      yield* play.click(HtmlLocator.role('button', { name: 'Retry' }));
      yield* wait(700);
      expect(play.root.all(HtmlLocator.role('radiogroup')).length).toBe(2);
    }),
  ));

/** Healthy services with no incidents in the window. */
const Quiet = Html.component({
  name: 'BlockUptimeStatusQuietTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    blockUptimeStatus(h, {
      key: 'quiet',
      ...GalleryUptimeStatus.uptimeOptions(false),
      incidents: [],
    }),
});

test('web uptime status says when the window had no incidents', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Quiet, {});
      expect(play.root.text()).toContain('No incidents in the last 90 days.');
    }),
  ));

/** The page read in German: uptime, days and times follow the caller's locale. */
const German = Html.component({
  name: 'BlockUptimeStatusGermanTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    blockUptimeStatus(h, {
      key: 'de',
      ...GalleryUptimeStatus.uptimeOptions(false),
      locale: 'de-DE',
    }),
});

test("web uptime status formats uptime in the caller's locale", () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(German, {});
      expect(play.root.text()).toMatch(/\d{2},\d{2}\s%/u);
      expect(play.root.text()).not.toMatch(/\d{2}\.\d{2}%/u);
    }),
  ));
