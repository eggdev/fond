import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockLayoutMorph } from '@/src/gallery-block-layout-morph';

const Demo = Html.component({
  name: 'BlockLayoutMorphTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockLayoutMorph(h)['block-layout-morph'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });
const radio = (name: string) => HtmlLocator.role('radio', { name });

test('web layout morph switches layouts, opens a room dialog, and requests it', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Rooms to book by the hour');
      expect(play.root.text()).toContain('Treatment room 1');

      yield* play.click(radio('Masonry'));
      yield* play.click(radio('List'));
      yield* play.click(radio('Helix'));

      yield* play.click(button(/Treatment room 1/u));
      expect(play.root.text()).toContain('A couch, a sink and a window onto the quay.');

      yield* play.click(button('Request this room'));
      expect(play.root.text()).toContain('Requested for tomorrow');

      yield* play.click(button('Close'));
      expect(play.root.text()).not.toContain('A couch, a sink and a window onto the quay.');
    }),
  ));
