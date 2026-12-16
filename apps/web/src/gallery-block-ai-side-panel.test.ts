import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockAiSidePanel } from '@/src/gallery-block-ai-side-panel';

const Demo = Html.component({
  name: 'BlockAiSidePanelTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockAiSidePanel(h)['block-ai-side-panel'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });
const composer = HtmlLocator.role('textbox', { name: 'Ask about this page' });
const panel = HtmlLocator.role('region', { name: 'Page assistant' });

test('web side panel proposes an edit as a word diff, applies it to the page and undoes it', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Late cancellation policy');
      expect(play.root.text()).toContain('may at its own discretion');

      yield* play.click(button('Make the fee rule clearer'));
      expect(play.root.text()).toContain('Reading the page');
      yield* TestClock.adjust('3 seconds');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Here is a clearer fee rule.');
      expect(play.root.get(HtmlLocator.label('Proposed edit'))).toBeDefined();

      yield* play.click(button('Apply'));
      expect(play.root.text()).toContain('Applied to the page.');
      expect(play.root.text()).toContain('the clinic charges a fee of half the price');

      yield* play.click(button('Undo'));
      expect(play.root.text()).toContain('may at its own discretion');
    }),
  ));

test('web side panel sends on Enter and stops the reply with Escape', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.fire(composer, 'input', { value: 'Summarise this page' });
      yield* play.fire(composer, 'keydown', { key: 'Enter', shift: false, composing: false });
      expect(play.root.text()).toContain('Reading the page');
      yield* TestClock.adjust('700 millis');
      yield* TestHost.settle;
      yield* play.fire(panel, 'keydown', { key: 'Escape' });
      expect(play.root.text()).toContain('Stopped.');
      const stopped = play.root.text();
      yield* TestClock.adjust('5 seconds');
      yield* TestHost.settle;
      expect(play.root.text()).toBe(stopped);

      yield* play.click(button('Close the assistant'));
      expect(play.root.text()).not.toContain('Fern reads only this page');
      expect(play.root.get(button('Ask Fern'))).toBeDefined();
    }),
  ));
