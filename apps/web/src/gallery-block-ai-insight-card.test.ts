import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockAiInsightCard } from '@/src/gallery-block-ai-insight-card';

const Demo = Html.component({
  name: 'BlockAiInsightCardTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockAiInsightCard(h)['block-ai-insight-card'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });
const plot = HtmlLocator.role('application', { name: /^Booked visits by day/u });
const card = HtmlLocator.role('region', { name: 'Booked visits this week' });
const keys = (key: string, shift = false) => ({ key, shift });

test('web insight card explains the figure word by word, fills in each reason and answers a follow-up', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).not.toContain('What moved it');

      yield* play.click(button('Explain why booked visits moved'));
      expect(play.root.text()).toContain('What moved it');
      yield* TestClock.adjust('300 millis');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Fewer missed slots from Tuesday');
      yield* TestClock.adjust('8 seconds');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Reminder texts went out a day earlier');
      expect(play.root.text()).toContain('+64');
      expect(play.root.text()).toContain('-23');

      yield* play.click(button('Will it last?'));
      yield* TestClock.adjust('4 seconds');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Mill Lane has booked its evening slots two weeks ahead.');

      yield* play.click(button('Hide'));
      expect(play.root.text()).not.toContain('What moved it');
    }),
  ));

test('web insight card reads each day with the arrow keys and stops an explanation with Escape', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.fire(plot, 'keydown', keys('Home'));
      expect(play.root.text()).toContain('Mon: 150 visits, last week 133');
      yield* play.fire(plot, 'keydown', keys('ArrowRight', true));
      expect(play.root.text()).toContain('Fri: 220 visits, last week 177');
      yield* play.fire(plot, 'keydown', keys('End'));
      expect(play.root.text()).toContain('Sun: 145 visits, last week 150');
      yield* play.fire(plot, 'blur', {});
      expect(play.root.text()).not.toContain('Sun: 145 visits');

      yield* play.click(button('Explain why booked visits moved'));
      yield* TestClock.adjust('500 millis');
      yield* TestHost.settle;
      yield* play.fire(card, 'keydown', keys('Escape'));
      const stopped = play.root.text();
      yield* TestClock.adjust('8 seconds');
      yield* TestHost.settle;
      expect(play.root.text()).toBe(stopped);
      expect(play.root.text()).not.toContain('Mill Lane opened evening slots');
    }),
  ));
