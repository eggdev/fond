import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockReleaseReadiness } from '@/src/gallery-block-release-readiness';

const Demo = Html.component({
  name: 'BlockReleaseReadinessTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockReleaseReadiness(h)['block-release-readiness'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

test('web release readiness ticks checks, starts rollout waves and resets', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Fernhill 4.2');
      expect(play.root.text()).toContain('2 checks left');
      expect(play.root.text()).toContain('2 of 4');
      expect(
        play.root.get(HtmlLocator.role('button', { name: 'Start release' })).attrs,
      ).toHaveProperty('disabled');

      yield* play.click(
        HtmlLocator.role('checkbox', { name: /Reminder texts read by two front desk leads/u }),
      );
      expect(play.root.text()).toContain('1 check left');

      yield* play.click(
        HtmlLocator.role('checkbox', { name: /Release notes ready for clinic managers/u }),
      );
      expect(play.root.text()).toContain('Every check is done');
      expect(play.root.text()).toContain('Ready when you are.');

      yield* play.click(HtmlLocator.role('button', { name: 'Start release' }));
      expect(play.root.text()).toContain('Rolling out to Pilot clinics');
      expect(play.root.text()).toContain('0 of 4 waves');

      for (let i = 0; i < 4; i++) {
        yield* TestClock.adjust('1000 millis');
        yield* TestHost.settle;
      }
      expect(play.root.text()).toContain('Live in every clinic');
      expect(play.root.text()).toContain('4 of 4 waves');

      yield* play.click(HtmlLocator.role('button', { name: 'Plan the next release' }));
      expect(play.root.text()).toContain('4 checks left');
      expect(play.root.text()).toContain('0 of 4');
    }),
  ));
