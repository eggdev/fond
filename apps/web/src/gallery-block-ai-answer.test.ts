import { expect, test } from 'bun:test';

import { blockAiAnswer } from '@repo/design-system/ui/web/block-ai-answer';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockAiAnswer } from '@/src/gallery-block-ai-answer';

const Demo = Html.component({
  name: 'BlockAiAnswerTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockAiAnswer(h)['block-ai-answer'](),
});

const copies: string[] = [];

const Fast = Html.component({
  name: 'BlockAiAnswerFast',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    blockAiAnswer(h, {
      key: 'fast',
      wordMs: 0,
      writeText: (value: string) => {
        copies.push(value);
        return Promise.resolve();
      },
    }),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });

test('web answer shows the article, opens a source from a citation and rates it', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      const text = () => play.root.text();
      expect(text()).toContain('How should a small clinic handle late cancellations?');
      expect(text()).toContain('Pick a cut-off and a fee');
      expect(text()).toContain('Refill chance');
      expect(text()).toContain('cut_off_hours: 24');
      expect(text()).toContain('6 sources');

      yield* play.click(button('Source 3: Fair fees for missed visits'));
      expect(text()).toContain('Patients accept a fee they were told about at booking.');
      yield* play.click(button('Thought for 1.2 s'));
      expect(text()).toContain('Late cancellations cost a clinic the slot.');

      yield* play.click(button('Good answer'));
      expect(play.root.get(button('Good answer'))?.attrs?.['aria-pressed']).toBe('true');
      yield* play.click(button('Good answer'));
      expect(play.root.get(button('Good answer'))?.attrs?.['aria-pressed']).toBe('false');
    }),
  ));

test('web answer streams a related question and stops with the words that arrived', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(button('What should a reminder text say?'));
      expect(play.root.text()).toContain('What should a reminder text say?');
      expect(play.root.get(button('Stop the reply'))).toBeDefined();
      yield* play.click(button('Stop the reply'));
      expect(play.root.text()).toContain('Stopped');
      expect(play.root.text()).not.toContain('Reminder text');
    }),
  ));

test('web answer finishes a typed follow-up and a new thread starts over', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Fast, {});
      const draft = HtmlLocator.label('Ask a follow-up');
      yield* play.fire(draft, 'input', { value: 'Anything else to know?' });
      yield* play.click(button('Send follow-up'));
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Anything else to know?');
      expect(play.root.text()).toContain(
        'Start with the cut-off: 24 hours works for most small clinics',
      );
      expect(play.root.text()).toContain('Related');

      yield* play.click(button('New thread'));
      expect(play.root.text()).toContain('Ask a question');
      expect(play.root.text()).toContain('How fast does a waitlist refill a slot?');
    }),
  ));

test('web answer copies its text and regenerates a shorter one', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Fast, {});
      yield* play.click(button('Copy answer'));
      yield* TestHost.settle;
      expect(copies.at(-1)?.startsWith('Set one clear cut-off')).toBe(true);
      expect(play.root.text()).toContain('Copied');

      yield* play.click(button(/^Regenerate/u));
      yield* play.click(HtmlLocator.role('menuitem', { name: 'Shorter' }));
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Refill the slot');
      expect(play.root.text()).toContain('cut_off_hours: 24');
    }),
  ));
