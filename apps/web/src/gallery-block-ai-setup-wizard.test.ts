import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockAiSetupWizard } from '@/src/gallery-block-ai-setup-wizard';

const Demo = Html.component({
  name: 'BlockAiSetupWizardTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockAiSetupWizard(h)['block-ai-setup-wizard'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });
const models = HtmlLocator.role('radiogroup', { name: 'Model' });
const wizard = HtmlLocator.role('region', { name: 'Assistant setup' });

test('web setup wizard syncs a source on a beat and walks the three steps', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('2 of 4 sources ready');

      yield* play.click(button('Connect Practitioner profiles'));
      expect(
        play.root.get(HtmlLocator.role('progressbar', { name: 'Syncing Practitioner profiles' })),
      ).toBeDefined();
      yield* TestClock.adjust('1400 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toMatch(/Syncing (4\d|5\d)%/u);
      yield* TestClock.adjust('1500 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('3 of 4 sources ready');

      yield* play.click(button('Continue'));
      expect(play.root.text()).toContain('Balanced, warm, 2 guardrails');
      yield* play.fire(models, 'keydown', { key: 'ArrowRight' });
      expect(play.root.text()).toContain('Careful, warm, 2 guardrails');
      yield* play.click(HtmlLocator.role('switch', { name: /Show sources under every answer/u }));
      expect(play.root.text()).toContain('Careful, warm, 3 guardrails');

      yield* play.click(button('Continue'));
      yield* play.click(button('What happens if I am late?'));
      expect(play.root.text()).toContain('Writing the answer');
      yield* TestClock.adjust('4 seconds');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('We hold your slot for 10 minutes.');
      expect(play.root.text()).toContain('Sources: Booking rules, Clinic handbook');

      yield* play.click(button('Publish'));
      expect(play.root.text()).toContain('Live');
      expect(play.root.text()).toContain('Patients can now ask it questions');
    }),
  ));

test('web setup wizard stops an answer at once with Escape and names the missing source', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(button('Continue'));
      yield* play.click(button('Continue'));
      yield* play.click(button('Can I bring my child to my physio visit?'));
      yield* TestClock.adjust('600 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Writing the answer');
      yield* play.fire(wizard, 'keydown', { key: 'Escape' });
      expect(play.root.text()).not.toContain('Writing the answer');
      const stopped = play.root.text();
      yield* TestClock.adjust('4 seconds');
      yield* TestHost.settle;
      expect(play.root.text()).toBe(stopped);

      yield* play.click(button('Who can see me on Saturday mornings?'));
      yield* TestClock.adjust('4 seconds');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Practitioner profiles is not connected.');
    }),
  ));
