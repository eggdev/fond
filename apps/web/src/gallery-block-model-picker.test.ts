import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBlockModelPicker } from '@/src/gallery-block-model-picker';

const Demo = Html.component({
  name: 'BlockModelPickerTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockModelPicker(h)['block-model-picker'](),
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

test('web model picker asks the server for a model and an effort and shows the choice', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Model for the clinic assistant');
      expect(play.root.text()).toContain('Juniper 3 from Kestrel.');
      expect(play.root.text()).toContain('400K');
      expect(play.root.text()).toContain('$3.00');

      const trigger = HtmlLocator.role('button', { name: /Model: Juniper 3, Medium effort/u });
      yield* play.click(trigger);
      yield* play.click(HtmlLocator.role('radio', { name: 'High' }));
      expect(play.root.text()).toContain('Thorough');
      const saving = HtmlLocator.role('button', { name: /Model: Juniper 3, High effort/u });
      expect(play.root.get(saving).attrs?.['aria-busy']).toBe('true');
      expect(play.root.get(HtmlLocator.role('radio', { name: 'Low' })).attrs).toHaveProperty(
        'disabled',
      );
      expect(
        play.root.get(HtmlLocator.role('radio', { name: /Larch Flash/u })).attrs,
      ).toHaveProperty('disabled');
      expect(play.root.text()).toContain('Saving the choice');
      yield* wait(500);
      expect(play.root.get(saving).attrs?.['aria-busy']).toBeUndefined();
      expect(
        play.root.get(HtmlLocator.role('radio', { name: /Larch Flash/u })).attrs,
      ).not.toHaveProperty('disabled');

      yield* play.click(HtmlLocator.role('radio', { name: /Larch Flash/u }));
      expect(play.root.text()).toContain('Larch Flash from Brightwater.');
      expect(play.root.text()).toContain('200K');
      expect(play.root.text()).toContain('$0.40');
      yield* wait(500);
    }),
  ));

test('web model picker shows its loading, error and empty states', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(Locator.all(play.root.container, Locator.attr('aria-busy', 'true')).length).toBe(2);
      expect(play.root.text()).toContain('The models did not load. Check your connection');
      expect(play.root.get(HtmlLocator.role('button', { name: 'Try again' }))).toBeDefined();
      expect(play.root.text()).toContain('No models are switched on');
    }),
  ));
