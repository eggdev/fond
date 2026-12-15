import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBlockPriorityBadges } from '@/src/gallery-block-priority-badges';

const Demo = Html.component({
  name: 'BlockPriorityBadgesTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockPriorityBadges(h)['block-priority-badges'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web priority badges lists the four levels, most pressing first', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.expect(HtmlLocator.role('list', { name: 'Priorities' })).toExist();
      const levels = Locator.all(play.root.container, Locator.attr('data-priority')).map(
        (node) => node.attrs?.['data-priority'],
      );
      expect(levels).toEqual(['urgent', 'high', 'medium', 'low']);
      expect(play.root.text()).toBe('UrgentHighMediumLow');
    }),
  ));
