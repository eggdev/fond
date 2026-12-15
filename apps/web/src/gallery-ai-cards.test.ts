import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryAiCards } from '@/src/gallery-ai-cards';

const ApprovalDemo = Html.component({
  name: 'GalleryApprovalCardTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryAiCards(h)['approval-card'](),
});

const RecommendationDemo = Html.component({
  name: 'GalleryRecommendationCardTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryAiCards(h)['recommendation-card'](),
});

const FineTuneDemo = Html.component({
  name: 'GalleryFineTuneCardTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryAiCards(h)['fine-tune-card'](),
});

const firstButtonNamed = (name: string) =>
  Locator.make(`first button ${name}`, (root) => {
    const match = Locator.elements(root).find(
      (node) => node.tag === 'button' && Locator.textOf(node).trim() === name,
    );
    return match === undefined ? [] : [match];
  });

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web approval card navigates questions, accepts custom answer, sends and restarts', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(ApprovalDemo, {});
      expect(play.root.text()).toContain('How many flavors should we launch?');
      const radio = HtmlLocator.role('radio', { name: 'Five (full case)' });
      yield* play.click(radio);
      expect(play.root.get(radio).attrs?.['aria-checked']).toBe('true');

      yield* play.click(HtmlLocator.role('button', { name: 'Next question' }));
      expect(play.root.text()).toContain('Which mix-ins should we stock?');
      const check = HtmlLocator.role('checkbox', { name: 'Chocolate chips' });
      yield* play.click(check);
      expect(play.root.get(check).attrs?.['aria-checked']).toBe('true');

      yield* play.click(HtmlLocator.role('button', { name: 'Go to question 3' }));
      expect(play.root.text()).toContain('Which market do we enter first?');
      yield* play.type(HtmlLocator.role('textbox', { name: 'Custom answer' }), 'Farmers markets');
      yield* play.click(HtmlLocator.role('button', { name: 'Send answers' }));
      expect(play.root.text()).toContain('Answers sent');

      yield* play.click(HtmlLocator.role('button', { name: 'Start over' }));
      expect(play.root.text()).toContain('How many flavors should we launch?');
    }),
  ));

test('web recommendation card toggles alternatives, promotes option, dismisses and accepts', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(RecommendationDemo, {});
      expect(play.root.text()).toContain('Want me to place this restock order?');
      expect(play.root.text()).toContain('High confidence');

      const alts = play.root.all(HtmlLocator.role('button', { name: 'Alternatives' }));
      expect(alts).toHaveLength(2);
      yield* play.click(firstButtonNamed('Alternatives'));
      expect(play.root.text()).toContain('Other options');

      yield* play.click(
        HtmlLocator.role('button', { name: 'Switch to vanilla_madagascar, Needs review' }),
      );
      expect(play.root.text()).toContain('Configure');

      yield* play.click(firstButtonNamed('Dismiss'));
      expect(play.root.text()).toContain('Dismissed');

      yield* play.click(HtmlLocator.role('button', { name: 'Configure' }));
      expect(play.root.text()).toContain('Accepted');
    }),
  ));

test('web fine-tune card switches layout, adjusts numeric parameters, picks type, applies and resets', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(FineTuneDemo, {});
      expect(play.root.text()).toContain('Flavor card');
      expect(play.root.text()).toContain('Adjust');

      const gridTab = HtmlLocator.role('tab', { name: 'grid layout' });
      yield* play.click(gridTab);
      expect(play.root.get(gridTab).attrs?.['aria-selected']).toBe('true');
      expect(play.root.text()).toContain('Edited');

      const widthSlider = HtmlLocator.role('slider', { name: 'W' });
      expect(play.root.get(widthSlider).attrs?.['aria-valuenow']).toBe('324');
      yield* play.focus(widthSlider);
      yield* play.press('ArrowUp');
      expect(play.root.get(widthSlider).attrs?.['aria-valuenow']).toBe('325');

      yield* play.click(HtmlLocator.role('button', { name: 'Type: Select type' }));
      yield* play.click(HtmlLocator.role('button', { name: 'Seasonal' }));
      expect(play.root.text()).toContain('Seasonal');

      yield* play.click(HtmlLocator.role('button', { name: 'Apply' }));
      expect(play.root.text()).toContain('Applied');

      yield* play.click(HtmlLocator.role('button', { name: 'Reset' }));
      expect(play.root.text()).toContain('Adjust');
      expect(play.root.get(widthSlider).attrs?.['aria-valuenow']).toBe('324');
    }),
  ));
