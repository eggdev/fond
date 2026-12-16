import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockSmartScheduler } from '@/src/gallery-block-smart-scheduler';

const Demo = Html.component({
  name: 'BlockSmartSchedulerTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSmartScheduler(h)['block-smart-scheduler'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

test('web smart scheduler parses a request, finds times, and sends an invite', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Find a time');

      yield* play.click(HtmlLocator.role('button', { name: 'Find times' }));
      expect(play.root.text()).toContain('Checking 3 calendars');

      yield* TestClock.adjust('1800 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Best');

      yield* play.click(HtmlLocator.role('button', { name: 'Draft invite' }));
      expect(play.root.text()).toContain('3 guests');

      yield* play.click(HtmlLocator.role('button', { name: 'Send invite' }));
      expect(play.root.text()).toContain('Invite sent to 3 people');
    }),
  ));
