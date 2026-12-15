import { expect, test } from 'bun:test';

import { blockMultiStepForm } from '@repo/design-system/ui/web/block-multi-step-form';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockMultiStepForm } from '@/src/gallery-block-multi-step-form';

const Demo = Html.component({
  name: 'BlockMultiStepFormTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockMultiStepForm(h)['block-multi-step-form'](),
});

const FastDemo = Html.component({
  name: 'BlockMultiStepFormFastTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => blockMultiStepForm(h, { key: 'multi-step-form-fast', createMs: 50 }),
});

const run = <A>(
  body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost | TestClock.TestClock>,
) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

test('web multi-step form validates clinic name and completes all 4 steps', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Set up your clinic');
      expect(play.root.text()).toContain('Your clinic');

      yield* play.click(HtmlLocator.role('button', { name: 'Continue' }));
      expect(play.root.text()).toContain('Enter the clinic name.');

      const fast = yield* HtmlPlay.make(FastDemo, {});
      yield* fast.fire(HtmlLocator.label('Clinic name'), 'input', {
        value: 'Harbour Street Physio',
      });
      yield* fast.click(HtmlLocator.role('button', { name: 'Continue' }));
      expect(fast.root.text()).toContain('Opening hours');

      yield* fast.click(HtmlLocator.role('button', { name: 'Continue' }));
      expect(fast.root.text()).toContain('Rooms and team');

      yield* fast.click(HtmlLocator.role('button', { name: 'Continue' }));
      expect(fast.root.text()).toContain('Check and create');
      expect(fast.root.text()).toContain('Harbour Street Physio');

      yield* fast.click(HtmlLocator.role('button', { name: 'Create Harbour Street Physio' }));
      yield* TestClock.adjust('200 millis');
      yield* TestHost.settle;
      expect(fast.root.text()).toContain('Harbour Street Physio is ready');

      yield* fast.click(HtmlLocator.role('button', { name: 'Start again' }));
      expect(fast.root.text()).toContain('Your clinic');
    }),
  ));
