import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockCycleProgress } from '@/src/gallery-block-cycle-progress';

const Demo = Html.component({
  name: 'BlockCycleProgressTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockCycleProgress(h)['block-cycle-progress'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web cycle progress renders cycle name, percentage, progressbar, and summary', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Cycle 24');
      expect(play.root.text()).toContain('68%');
      expect(play.root.text()).toContain('3 days remaining · 24/35 issues');
      expect(
        play.root.get(HtmlLocator.role('progressbar', { name: 'Cycle 24 progress' })).attrs?.[
          'aria-valuenow'
        ],
      ).toBe('68');
    }),
  ));
