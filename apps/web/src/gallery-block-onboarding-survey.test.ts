import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockOnboardingSurvey } from '@/src/gallery-block-onboarding-survey';

const Demo = Html.component({
  name: 'BlockOnboardingSurveyTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockOnboardingSurvey(h)['block-onboarding-survey'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string) => HtmlLocator.role('button', { name });
const radio = (name: string | RegExp) => HtmlLocator.role('radio', { name });

test('web onboarding survey answers questions, steps back, and reaches setup', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Welcome to Fernhill');
      expect(play.root.text()).toContain('Step 1 of 3');
      expect(play.root.text()).toContain('What kind of practice do you run?');

      yield* play.click(radio(/Dental/u));
      yield* play.click(button('Continue'));
      expect(play.root.text()).toContain('Step 2 of 3');
      expect(play.root.text()).toContain('How many practitioners take bookings?');

      yield* play.click(button('Back'));
      expect(play.root.text()).toContain('Step 1 of 3');

      yield* play.click(button('Continue'));
      yield* play.click(button('Skip'));
      expect(play.root.text()).toContain('Step 3 of 3');

      yield* play.click(button('Skip'));
      expect(play.root.text()).toContain('Setting up your workspace');
      expect(play.root.text()).toContain('Add visit types for dental');
    }),
  ));
