import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as BlockCallInsightsData from '@repo/design-system/ui/block-call-insights-data';
import { blockCallInsights } from '@repo/design-system/ui/native/block-call-insights';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

const Inner = Native.component({
  name: 'NativeCallInsightsInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => blockCallInsights(h, { key: 'call', beatMs: 0, writeMs: 0 }),
});
const Root = Native.component({
  name: 'NativeCallInsightsTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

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

test('native call insights picks a moment, plays its quote and gives each control its own label', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Paying per practitioner gets expensive');
      expect(play.root.text()).toContain('High risk');

      yield* play.fire(starts('Interest at 26:30'), 'press');
      expect(play.root.text()).toContain('If the waitlist fills even three slots a week');

      yield* play.fire(exact('Play the quote'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('0:00 / ');
      expect(play.root.get(exact('Play the quote'))).toBeDefined();
    }),
  ));

test('native call insights lowers the risk as steps are ticked and writes the summary again', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      yield* play.fire(starts('Send pricing'), 'press');
      yield* play.fire(starts('Book a records import'), 'press');
      expect(play.root.text()).toContain('Medium risk');
      yield* play.fire(starts('Share the Northgate'), 'press');
      expect(play.root.text()).toContain('Low risk');

      yield* play.fire(exact('Write the summary again'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain(BlockCallInsightsData.SUMMARY);
    }),
  ));
