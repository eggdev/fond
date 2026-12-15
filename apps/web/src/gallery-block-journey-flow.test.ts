import { expect, test } from 'bun:test';

import * as JourneyFlow from '@repo/design-system/fixtures/journey-flow';
import { blockJourneyFlow } from '@repo/design-system/ui/web/block-journey-flow';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBlockJourneyFlow } from '@/src/gallery-block-journey-flow';

const Demo = Html.component({
  name: 'BlockJourneyFlowTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockJourneyFlow(h)['block-journey-flow'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

/** The live block's control, the first of the frames on the page. */
const first = (locator: Locator.Locator) =>
  Locator.make(`first ${locator.description}`, (root) => locator.all(root).slice(0, 1));
const wait = (ms: number) =>
  Effect.gen(function* () {
    yield* TestClock.adjust(`${ms} millis`);
    yield* TestHost.settle;
  });

test('web journey flow switches channels and pins a node trace', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Booking journey');
      expect(play.root.text()).toContain('8,000');
      expect(play.root.text()).toContain('3,030');
      expect(play.root.text()).toContain('37.9%');
      expect(play.root.text()).toContain('The biggest drop is at picking a time.');

      yield* play.click(first(HtmlLocator.role('radio', { name: 'Search' })));
      expect(play.root.text()).toContain('4,200');
      expect(play.root.text()).toContain('1,722');
      expect(play.root.text()).toContain(
        'Search: 4,200 visited, 1,722 attended, 41.0%. The biggest drop is at picking a time.',
      );

      yield* play.click(HtmlLocator.role('option', { name: /^Visited:/u }));
      expect(play.root.text()).toContain('Visited: 8,000 people from all channels.');
    }),
  ));

test('web journey flow traces a node from the keyboard', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      const diagram = HtmlLocator.role('listbox', { name: /^Booking journey by channel\./u });
      yield* play.focus(diagram);
      expect(play.root.text()).toContain('Search: 4,200 visited');
      yield* play.fire(diagram, 'keydown', { key: 'End' });
      expect(play.root.text()).toContain('Attended: 3,030 people, 37.9% of everyone.');
      yield* play.fire(diagram, 'keydown', { key: 'ArrowUp' });
      expect(play.root.text()).toContain(
        'Did not attend: 468 people, 13.4% of the 3,498 who confirmed.',
      );
    }),
  ));

test('web journey flow shows loading, an error that retries, and an empty state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Loading');
      expect(play.root.text()).toContain('Could not load the visits. Try again.');
      expect(play.root.text()).toContain('No visits yet');

      yield* play.click(HtmlLocator.role('button', { name: 'Retry' }));
      expect(play.root.text()).not.toContain('Could not load the visits');
      yield* wait(700);
      expect(play.root.all(HtmlLocator.role('listbox')).length).toBe(2);
    }),
  ));

const Localized = Html.component({
  name: 'BlockJourneyFlowLocaleTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    blockJourneyFlow(h, {
      title: 'Buchungsweg',
      channels: JourneyFlow.journeyChannels,
      steps: JourneyFlow.journeySteps,
      diagramLabel: 'Buchungsweg nach Kanal',
      locale: 'de-DE',
      empty: { title: 'Noch keine Besuche' },
      labels: { conversion: 'Quote' },
    }),
});

test('web journey flow prints figures in the caller locale', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Localized, {});
      expect(play.root.text()).toContain('8.000');
      expect(play.root.text()).toContain('37,9');
      expect(play.root.text()).toContain('Quote');
    }),
  ));
