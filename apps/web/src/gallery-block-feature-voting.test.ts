import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockFeatureVoting } from '@/src/gallery-block-feature-voting';

const Demo = Html.component({
  name: 'BlockFeatureVotingTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockFeatureVoting(h)['block-feature-voting'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web feature voting votes, detects similar ideas, and posts anyway', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Ideas for Fernhill');
      expect(play.root.text()).toContain('You voted on 1 of 6 ideas.');

      yield* play.click(
        HtmlLocator.role('button', {
          name: /Vote for Two-way sync with the clinic's own calendar/u,
        }),
      );
      expect(play.root.text()).toContain('You voted on 2 of 6 ideas.');

      yield* play.click(HtmlLocator.role('button', { name: 'Suggest an idea' }));
      yield* play.fire(HtmlLocator.label('Your idea'), 'input', { value: 'calendar sync' });
      expect(play.root.text()).toContain('1 idea looks the same.');
      expect(play.root.text()).toContain('Post anyway');

      yield* play.click(HtmlLocator.role('button', { name: 'Post anyway' }));
      expect(play.root.text()).toContain('Calendar sync');
      expect(play.root.text()).toContain('You voted on 3 of 7 ideas.');
    }),
  ));
