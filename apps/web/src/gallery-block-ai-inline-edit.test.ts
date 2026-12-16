import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBlockAiInlineEdit } from '@/src/gallery-block-ai-inline-edit';

const Demo = Html.component({
  name: 'BlockAiInlineEditTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockAiInlineEdit(h)['block-ai-inline-edit'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });
/** The Undo on the bar under a paragraph, which has its word on it, not the icon in the header. */
const barUndo = Locator.make('Undo on the bar', (root) =>
  Locator.elements(root).filter((n) => n.tag === 'button' && Locator.textOf(n).trim() === 'Undo'),
);
const doc = HtmlLocator.role('group', { name: /^Policy text/u });
const section = HtmlLocator.role('region', { name: 'Late cancellation policy' });
const keys = (key: string, held: { readonly shift?: boolean; readonly ctrl?: boolean } = {}) => ({
  key,
  shift: held.shift === true,
  ctrl: held.ctrl === true,
  meta: false,
  alt: false,
});

test('web inline edit moves and extends the selection with the arrow keys', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Select a sentence');
      yield* play.fire(doc, 'keydown', keys('ArrowRight'));
      expect(play.root.text()).toContain('In sentence 1 of 6');
      yield* play.fire(doc, 'keydown', keys('ArrowRight', { shift: true }));
      yield* play.fire(doc, 'keydown', keys('ArrowRight'));
      expect(play.root.text()).toContain('In sentence 3 of 6');
    }),
  ));

test('web inline edit streams a rewrite, accepts it and takes it back with Undo', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.fire(doc, 'keydown', keys('ArrowRight'));
      yield* play.fire(doc, 'keydown', keys('k', { ctrl: true }));
      expect(play.root.get(HtmlLocator.label('Ask for a change to 1 sentence'))).toBeDefined();

      yield* play.click(button(/^Make it shorter/u));
      expect(play.root.text()).toContain('Rewriting 1 sentence');
      yield* TestClock.adjust('900 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Accept or reject each change');
      expect(play.root.text()).toContain('Cancelling under 24 hours before a visit costs $40.');

      yield* play.click(button('Accept the change'));
      expect(play.root.text()).toContain('1 sentence rewritten');
      expect(play.root.text()).not.toContain('will be charged a fee of $40');

      yield* play.click(barUndo);
      expect(play.root.text()).toContain('will be charged a fee of $40');
    }),
  ));

test('web inline edit keeps only the finished changes when Escape stops a rewrite', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.fire(doc, 'keydown', keys('ArrowRight'));
      yield* play.click(button(/^Rewrite/u));
      yield* play.fire(HtmlLocator.label('Ask for a change to 1 sentence'), 'input', {
        value: 'make it clearer',
      });
      yield* play.fire(
        HtmlLocator.label('Ask for a change to 1 sentence'),
        'keydown',
        keys('Enter'),
      );
      yield* TestClock.adjust('100 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Rewriting 1 sentence');
      yield* play.fire(section, 'keydown', keys('Escape'));
      expect(play.root.text()).not.toContain('Rewriting');
      expect(play.root.text()).toContain('will be charged a fee of $40');
    }),
  ));

test('web inline edit adds a typed sentence to the end of the document', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      const add = HtmlLocator.label('Add a sentence');
      yield* play.fire(add, 'input', { value: 'Please call us' });
      yield* play.fire(add, 'keydown', { key: 'Enter' });
      expect(play.root.text()).toContain('Please call us.');
      expect(play.root.text()).toContain('edited');
    }),
  ));
