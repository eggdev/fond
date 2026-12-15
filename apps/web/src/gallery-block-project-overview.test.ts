import { expect, test } from 'bun:test';

import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockProjectOverview } from '@/src/gallery-block-project-overview';

const Demo = Html.component({
  name: 'BlockProjectOverviewTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockProjectOverview(h)['block-project-overview'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(TestHost.layer())));

test('web project overview renders status counts', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('In Progress');
      expect(play.root.text()).toContain('8');
      expect(play.root.text()).toContain('In Review');
      expect(play.root.text()).toContain('3');
      expect(play.root.text()).toContain('Completed');
      expect(play.root.text()).toContain('24');
    }),
  ));
