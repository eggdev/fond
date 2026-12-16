import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockOnboardingIllustration } from '@/src/gallery-block-onboarding-illustration';

const Demo = Html.component({
  name: 'BlockOnboardingIllustrationTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockOnboardingIllustration(h)['block-onboarding-illustration'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });

test('web onboarding illustration steps forward, back, jumps via dots, and skips', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Step 1 of 4');
      expect(play.root.text()).toContain('Bring your clinic in');

      yield* play.click(button('Next'));
      expect(play.root.text()).toContain('Step 2 of 4');
      expect(play.root.text()).toContain('Forms ready on day one');

      yield* play.click(button('Back'));
      expect(play.root.text()).toContain('Step 1 of 4');

      yield* play.click(button(/Step 4:/u));
      expect(play.root.text()).toContain('You are ready for bookings');
      expect(play.root.text()).toContain('Get started');

      yield* play.click(button('Get started'));
      expect(play.root.text()).toContain('Your tour is done');
      expect(play.root.text()).toContain('Replay the tour');

      yield* play.click(button('Replay the tour'));
      expect(play.root.text()).toContain('Bring your clinic in');
    }),
  ));
