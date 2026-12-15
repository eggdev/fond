import { expect, test } from 'bun:test';

import * as AccountHealth from '@repo/design-system/fixtures/account-health';
import { blockAccountHealth } from '@repo/design-system/ui/web/block-account-health';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBlockAccountHealth } from '@/src/gallery-block-account-health';

const Demo = Html.component({
  name: 'BlockAccountHealthTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockAccountHealth(h)['block-account-health'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const button = (name: string) => HtmlLocator.role('button', { name });
/** The live block's control, the first of the frames on the page. */
const first = (locator: Locator.Locator) =>
  Locator.make(`first ${locator.description}`, (root) => locator.all(root).slice(0, 1));
const wait = (ms: number) =>
  Effect.gen(function* () {
    yield* TestClock.adjust(`${ms} millis`);
    yield* TestHost.settle;
  });

test('web account health opens on 30 days and asks for 90, which loads', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Calder and Wren Physiotherapy');
      expect(play.root.text()).toContain('Renews Dec 12, 42 days left');
      expect(play.root.text()).toContain('Down 4 points over 30 days.');
      expect(play.root.text()).toContain('Down12.6%');
      expect(play.root.text()).not.toContain('Down26.2%');

      yield* play.click(first(HtmlLocator.role('radio', { name: '90 days' })));
      expect(play.root.text()).not.toContain('Down12.6%');
      yield* wait(700);
      expect(play.root.text()).toContain('Down 9 points over 90 days.');
      expect(play.root.text()).toContain('Down26.2%');
      expect(play.root.text()).toContain('Up200.0%');
      expect(play.root.text()).not.toContain('Down12.6%');
    }),
  ));

test('web account health writes a new summary after a wait and ignores a second press', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Bookings fell 26.2% in 90 days');

      yield* play.click(first(button('Write again')));
      expect(play.root.text()).toContain('Writing a new summary');
      expect(play.root.get(first(button('Writing'))).attrs).toHaveProperty('disabled');
      expect(play.root.text()).toContain('Bookings fell 26.2% in 90 days');

      yield* wait(1100);
      expect(play.root.text()).toContain('Staff sign-ins are down 26.3%');
      expect(play.root.text()).not.toContain('Writing a new summary');
      expect(play.root.all(button('Write again')).length).toBe(1);
    }),
  ));

test('web account health files the next step as a task', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Call Tomas Lindqvist by Nov 14');
      yield* play.click(first(button('Add to my tasks')));
      // While the CRM saves, the button says so and a second press sends nothing.
      const adding = play.root.get(button('Adding to my tasks'));
      expect(adding.attrs).toHaveProperty('disabled');
      expect(adding.attrs?.['aria-busy']).toBe('true');
      yield* wait(700);
      // The CRM turns the first save down: the card says so and the button offers it again.
      // The task error joins the error frame's load error as an alert.
      expect(play.root.all(HtmlLocator.role('alert'))).toHaveLength(2);
      expect(play.root.text()).toContain('Could not add the task. Try again.');
      yield* play.click(first(button('Add to my tasks')));
      // While the retry saves, the old error steps aside.
      expect(play.root.text()).not.toContain('Could not add the task');
      yield* wait(700);
      expect(play.root.get(button('Added to my tasks')).attrs).toHaveProperty('disabled');
      expect(play.root.text()).not.toContain('Could not add the task');
    }),
  ));

test('web account health shows loading, an error that retries, and an empty state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Loading');
      expect(play.root.text()).toContain('Could not load the signals. Try again.');
      expect(play.root.text()).toContain('No signals yet');

      yield* play.click(button('Retry'));
      expect(play.root.text()).not.toContain('Could not load the signals');
      yield* wait(700);
      expect(play.root.all(HtmlLocator.role('list', { name: 'Signals' })).length).toBe(2);
    }),
  ));

const Localized = Html.component({
  name: 'BlockAccountHealthLocaleTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    blockAccountHealth(h, {
      ...AccountHealth.accountHealthAccount,
      locale: 'de-DE',
      scoreChange: -4,
      signals: AccountHealth.accountSignalsFor('30'),
      periods: AccountHealth.accountHealthPeriods,
      summary: 'Zusammenfassung',
      empty: { title: 'Noch keine Signale' },
      labels: { renews: 'Verlängert am {date}, noch {days} Tage', down: 'Runter' },
    }),
});

test('web account health prints dates and shares in the caller locale, with no actions unasked', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Localized, {});
      expect(play.root.text()).toContain('Verlängert am 12. Dez., noch 42 Tage');
      expect(play.root.text()).toMatch(/Runter12,6\s%/u);
      expect(play.root.query(button('Write again'))).toBeUndefined();
      expect(play.root.query(button('Add to my tasks'))).toBeUndefined();
    }),
  ));
