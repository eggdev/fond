import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockPromptStudio } from '@/src/gallery-block-prompt-studio';

const Demo = Html.component({
  name: 'BlockPromptStudioTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockPromptStudio(h)['block-prompt-studio'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

test('web prompt studio switches test cases, runs a reply and promotes a version', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Visit reminder');
      expect(play.root.text()).toContain('Draft');

      yield* play.click(HtmlLocator.role('button', { name: 'Child check-up' }));
      yield* play.click(HtmlLocator.role('button', { name: 'Run test' }));
      expect(play.root.text()).toContain('Thinking');

      for (let i = 0; i < 60; i++) {
        yield* TestClock.adjust('42 millis');
        yield* TestHost.settle;
      }
      expect(play.root.text()).toContain('Reply finished.');
      expect(play.root.text()).toContain('Hello Tomas');

      yield* play.click(HtmlLocator.role('button', { name: 'Compare with production' }));
      expect(play.root.text()).toContain('Changes from v3 to v4');

      yield* play.click(HtmlLocator.role('button', { name: 'Promote v4' }));
      expect(play.root.text()).toContain('v4 is now in production.');
      yield* play.click(HtmlLocator.role('button', { name: 'Undo' }));
      expect(play.root.text()).toContain('Back to v3 in production.');
    }),
  ));
