import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockCatchUp } from '@/src/gallery-block-catch-up';

const Demo = Html.component({
  name: 'BlockCatchUpTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockCatchUp(h)['block-catch-up'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web catch-up switches ranges, starts reading, and stops on demand', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Welcome back, Priya');
      expect(play.root.text()).toContain('4 tools connected');

      yield* play.click(HtmlLocator.role('button', { name: '1 day' }));
      expect(play.root.text()).toContain('for the last 1 day');

      yield* play.click(HtmlLocator.role('button', { name: 'Catch me up' }));
      expect(play.root.text()).toContain('Reading your tools');

      yield* play.click(HtmlLocator.role('button', { name: 'Stop reading' }));
      expect(play.root.text()).toContain('Stopped, 0 of 3 read');
      expect(play.root.text()).toContain('Mark all as read');
    }),
  ));
