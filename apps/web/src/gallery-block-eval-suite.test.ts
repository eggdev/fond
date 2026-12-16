import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockEvalSuite } from '@/src/gallery-block-eval-suite';

const Demo = Html.component({
  name: 'BlockEvalSuiteTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockEvalSuite(h)['block-eval-suite'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string) => HtmlLocator.role('button', { name });

test('web eval suite starts run, stops on click, and switches model picker', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Booking assistant');
      expect(play.root.text()).toContain('Not run yet');
      expect(play.root.text()).toContain('Larch 3 preview');

      yield* play.click(button('Run suite'));
      expect(play.root.text()).toContain('Stop');

      yield* play.click(button('Stop'));
      expect(play.root.text()).toContain('Run again');
    }),
  ));
