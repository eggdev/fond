import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBlockLeadScoring } from '@/src/gallery-block-lead-scoring';

const Demo = Html.component({
  name: 'BlockLeadScoringTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockLeadScoring(h)['block-lead-scoring'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const wait = (ms: number) =>
  Effect.gen(function* () {
    yield* TestClock.adjust(`${ms} millis`);
    yield* TestHost.settle;
  });

/** The button of the live block: the first on the page, above the loading, error and empty ones. */
const live = (name: string | RegExp) =>
  Locator.make(`live ${String(name)}`, (root) =>
    Locator.all(root, HtmlLocator.role('button', { name })).slice(0, 1),
  );

test('web lead scoring opens a lead, sorts, and sends it to the sales tool', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Inbound leads');
      expect(play.root.text()).toContain('7 leads, 3 strong fits');
      expect(play.root.text()).toContain('Pricing page twice');
      expect(play.root.text()).toContain('12 min');

      yield* play.click(live(/Tobias Grant/u));
      expect(play.root.text()).toContain('Demo booked');
      yield* play.click(live('Newest'));
      expect(play.root.get(live('Newest')).attrs?.['aria-pressed']).toBe('true');

      const send = live('Send Tobias Grant to Pipeway');
      yield* play.click(send);
      expect(play.root.text()).toContain('Sending to Pipeway');
      yield* wait(900);
      expect(play.root.text()).toContain('Sent to Pipeway');
      expect(play.root.text()).toContain('Deal created in the New leads stage');
    }),
  ));

test('web lead scoring rescores lead by lead and stops on request', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(live('Rescore the leads'));
      expect(play.root.text()).toContain('Rescoring 7 leads');
      yield* wait(700);
      yield* play.keydown(live('Stop rescoring'), 'Escape');
      yield* wait(330);
      expect(play.root.text()).toContain('7 leads,');
      yield* play.click(live('Rescore the leads'));
      yield* wait(330 * 8);
      expect(play.root.text()).toContain('7 leads,');
    }),
  ));

test('web lead scoring shows its loading, error and empty states, and retries', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Loading the leads');
      expect(play.root.text()).toContain('The leads did not load.');
      expect(play.root.text()).toContain('No new leads');
      yield* play.click(live('Try again'));
      yield* wait(600);
      expect(play.root.text()).not.toContain('The leads did not load.');
    }),
  ));
