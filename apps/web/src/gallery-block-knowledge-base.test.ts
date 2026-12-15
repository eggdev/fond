import { expect, test } from 'bun:test';

import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockKnowledgeBase } from '@/src/gallery-block-knowledge-base';

const Demo = Html.component({
  name: 'BlockKnowledgeBaseTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockKnowledgeBase(h)['block-knowledge-base'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(TestHost.layer())));

test('web knowledge base removes/undoes a source and searches passages', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Clinic handbook');
      expect(play.root.text()).toContain('Cancellation and no-show policy.pdf');

      yield* play.click(
        HtmlLocator.role('button', {
          name: 'Remove Cancellation and no-show policy.pdf from the knowledge base',
        }),
      );
      expect(play.root.text()).toContain('Removed Cancellation and no-show policy.pdf.');

      yield* play.click(HtmlLocator.role('button', { name: 'Undo' }));
      expect(play.root.text()).toContain('Cancellation and no-show policy.pdf');

      yield* play.click(HtmlLocator.role('tab', { name: 'Test a question' }));
      expect(play.root.text()).toContain('What is the no-show fee?');
    }),
  ));
