import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { blockCancelFlow } from '@repo/design-system/ui/native/block-cancel-flow';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

const flow = (holdMs: number) => {
  const Inner = Native.component({
    name: 'NativeCancelFlowInner',
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => blockCancelFlow(h, { key: 'cancel', holdMs }),
  });
  return Native.component({
    name: 'NativeCancelFlowTest',
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
  });
};

const starts = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']).startsWith(label)),
  );

const exact = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => n.props?.['accessibilityLabel'] === label),
  );

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );

test('native cancel flow picks a reason, takes an offer and starts again', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(flow(0), {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Why are you cancelling?');
      yield* play.fire(starts('We do not use it enough'), 'press');
      yield* play.fire(exact('Continue'), 'press');
      expect(play.root.text()).toContain('billing starts again on Feb 1, 2027');
      yield* play.fire(exact('3 months'), 'press');
      yield* play.fire(exact('Pause for 3 months'), 'press');
      expect(play.root.text()).toContain('Your plan is paused until Mar 1, 2027.');
      yield* play.fire(exact('Done'), 'press');
      expect(play.root.text()).toContain('Why are you cancelling?');
    }),
  ));

test('native cancel flow cancels once the button is held, then keeps the plan', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(flow(0), {});
      yield* TestHost.settle;
      yield* play.fire(starts('It costs too much'), 'press');
      yield* play.fire(exact('Continue'), 'press');
      yield* play.fire(exact('Continue to cancel'), 'press');
      expect(play.root.text()).toContain('Before you go');
      yield* play.fire(starts('Hold to cancel plan'), 'pressIn');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Your plan is cancelled');
      yield* play.fire(exact('Keep my plan'), 'press');
      expect(play.root.text()).toContain('Why are you cancelling?');
    }),
  ));

test('native cancel flow does not cancel when the touch ends early', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(flow(60_000), {});
      yield* TestHost.settle;
      yield* play.fire(starts('Something is missing'), 'press');
      yield* play.fire(exact('Continue'), 'press');
      yield* play.fire(exact('Continue to cancel'), 'press');
      yield* play.fire(starts('Hold to cancel plan'), 'pressIn');
      yield* play.fire(starts('Hold to cancel plan'), 'pressOut');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Your plan is cancelled');
      expect(play.root.text()).toContain('Before you go');
    }),
  ));
