import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { agentRoutines } from '@repo/design-system/ui/native/block-agent-routines';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

const Inner = Native.component({
  name: 'NativeRoutinesInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => agentRoutines(h, { key: 'routines', beatMs: 0 }),
});
const Root = Native.component({
  name: 'NativeRoutinesTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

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

test('native routines turn a routine on and change when it runs', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('3 of 4 on schedule');

      yield* play.fire(exact('Room clash watch on schedule'), 'change', { checked: true });
      expect(play.root.text()).toContain('4 of 4 on schedule');

      yield* play.fire(exact('Weekly rota check'), 'press');
      expect(play.root.text()).toContain('Next run Fri 13 Nov, 16:00.');
      yield* play.fire(exact('Daily'), 'press');
      expect(play.root.text()).toContain('Next run Tue 10 Nov, 16:00.');
      yield* play.fire(exact('Done editing Weekly rota check'), 'press');
      expect(play.root.text()).not.toContain('Next run Tue');
    }),
  ));

test('native routines run by hand to the end, each button with its own spoken label', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(exact('Run now: Room clash watch'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Room clash watch finished.');
      expect(play.root.text()).toContain('Last run Tue 10 Nov, 07:42');
      expect(() => play.root.get(exact('Run now: Morning no-show sweep'))).not.toThrow();
    }),
  ));
