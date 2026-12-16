import { expect, test } from 'bun:test';

import { blockCancelFlow } from '@repo/design-system/ui/web/block-cancel-flow';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockCancelFlow } from '@/src/gallery-block-cancel-flow';

const Demo = Html.component({
  name: 'BlockCancelFlowTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockCancelFlow(h)['block-cancel-flow'](),
});

const Fast = Html.component({
  name: 'BlockCancelFlowFast',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => blockCancelFlow(h, { key: 'fast', holdMs: 0 }),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });

test('web cancel flow needs a reason before it continues', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Why are you cancelling?');
      expect(play.root.text()).toContain('Nothing changes until the last step.');
      expect(play.root.get(button('Continue')).attrs?.['disabled']).toBe('');
      yield* play.click(button(/^It costs too much/u));
      expect(play.root.get(button('Continue')).attrs?.['disabled']).toBeUndefined();
      yield* play.click(button('Continue'));
      expect(play.root.text()).toContain('Move to Solo instead');
      expect(play.root.text()).toContain('$29');
    }),
  ));

test('web cancel flow takes an offer, goes back and starts again', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Fast, {});
      yield* play.click(button(/^We do not use it enough/u));
      yield* play.click(button('Continue'));
      expect(play.root.text()).toContain('billing starts again on Feb 1, 2027');
      yield* play.click(HtmlLocator.role('radio', { name: '3 months' }));
      expect(play.root.text()).toContain('Mar 1, 2027');
      yield* play.click(button('Pause for 3 months'));
      expect(play.root.text()).toContain('Your plan is updated');
      expect(play.root.text()).toContain('Your plan is paused until Mar 1, 2027.');
      yield* play.click(button('Done'));
      expect(play.root.text()).toContain('Why are you cancelling?');
    }),
  ));

test('web cancel flow holds the button to cancel, then keeps the plan', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Fast, {});
      yield* play.click(button(/^It costs too much/u));
      yield* play.click(button('Continue'));
      yield* play.click(button('Continue to cancel'));
      expect(play.root.text()).toContain('Before you go');
      const hold = button(/^Hold to cancel plan/u);
      yield* play.fire(hold, 'pointerdown');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Your plan is cancelled');
      yield* play.click(button('Keep my plan'));
      expect(play.root.text()).toContain('Why are you cancelling?');
    }),
  ));

test('web cancel flow ignores a press that ends before the hold is done', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(
        Html.component({
          name: 'BlockCancelFlowSlow',
          model: Schema.Null,
          message: UiSchema.TaggedEnum({}),
        }).make({
          init: () => null,
          update: {},
          view: (h) => blockCancelFlow(h, { key: 'slow', holdMs: 60_000 }),
        }),
        {},
      );
      yield* play.click(button(/^Something is missing/u));
      yield* play.click(button('Continue'));
      yield* play.click(button('Continue to cancel'));
      const hold = button(/^Hold to cancel plan/u);
      yield* play.fire(hold, 'pointerdown');
      yield* play.fire(hold, 'pointerup');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Before you go');
      expect(play.root.text()).not.toContain('Your plan is cancelled');
    }),
  ));
