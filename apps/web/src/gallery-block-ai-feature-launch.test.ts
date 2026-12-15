import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockAiFeatureLaunch } from '@/src/gallery-block-ai-feature-launch';

const Demo = Html.component({
  name: 'BlockAiFeatureLaunchTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockAiFeatureLaunch(h)['block-ai-feature-launch'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const card = HtmlLocator.role('region', { name: 'Feature launch card' });
const button = (name: string | RegExp) => HtmlLocator.role('button', { name });

test('the tour advances on a beat, shows the steps it has reached and returns to a picked one', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('1 of 3');
      expect(play.root.text()).toContain('Spots the gap');
      expect(play.root.all(button(/^Show step 2/u))).toHaveLength(0);

      yield* TestClock.adjust('3700 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('2 of 3');
      expect(play.root.text()).toContain('Asks the waitlist');
      expect(play.root.get(button('Show step 2 of 3: Asks the waitlist'))).toBeDefined();

      yield* play.click(button('Show step 1 of 3: Spots the gap'));
      expect(play.root.text()).toContain('1 of 3');
    }),
  ));

test('the tour holds while the pointer is on the card and resumes when it leaves', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.fire(card, 'pointerenter');
      yield* TestClock.adjust('8000 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('1 of 3');

      yield* play.fire(card, 'pointerleave');
      yield* TestClock.adjust('3700 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('2 of 3');
    }),
  ));

test('the switch, Try it now and Learn more say what they did', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(HtmlLocator.role('switch', { name: 'Turn on for my workspace' }));
      expect(play.root.text()).toContain('On for all four clinics');

      yield* play.click(button('Try it now'));
      expect(play.root.text()).toContain('A sample cancellation is on your calendar');

      yield* play.click(button('Learn more'));
      expect(play.root.text()).toContain('The Gap filler guide opened in a new tab');
    }),
  ));
