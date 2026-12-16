import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockSupportConversation } from '@/src/gallery-block-support-conversation';

const Demo = Html.component({
  name: 'BlockSupportConversationTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSupportConversation(h)['block-support-conversation'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

test('web support conversation sends quick replies, receives a reply, and resolves/reopens', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Wrong clinic on Tuesday sessions');

      yield* play.click(HtmlLocator.role('button', { name: 'They look right now' }));
      expect(play.root.text()).toContain('Priya is writing');

      yield* TestClock.adjust('2200 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain("never change a clinic's address again");

      yield* play.click(HtmlLocator.role('button', { name: 'Resolve' }));
      expect(play.root.text()).toContain('You marked this resolved');
      expect(play.root.text()).toContain('Reopen the conversation to reply.');

      yield* play.click(HtmlLocator.role('button', { name: 'Reopen' }));
      expect(play.root.text()).not.toContain('You marked this resolved');
    }),
  ));
