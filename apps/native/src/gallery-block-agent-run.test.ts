import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { agentRun } from '@repo/design-system/ui/native/block-agent-run';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

const Inner = Native.component({
  name: 'NativeRunInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => agentRun(h, { key: 'run', beatMs: 0 }),
});
const Root = Native.component({
  name: 'NativeRunTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const labelled = (label: string) =>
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

test('native run waits for approval, shows the diff and writes the files once approved', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Waiting for you');
      expect(play.root.text()).toContain('Larch wants to write 2 files.');

      yield* play.fire(labelled('day-picker.tsx'), 'press');
      expect(play.root.text()).toContain('Join the waitlist');

      yield* play.fire(exact('Approve and write'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Ran 8 steps in 8s');
      expect(play.root.text()).toContain('18 of 18');

      yield* play.fire(exact('Open pull request'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Pull request 612 is open');
    }),
  ));

test('native run opens a step, rejects a change and starts again', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      yield* play.fire(labelled('Planned the change'), 'press');
      expect(play.root.text()).toContain('Find where full days are decided.');
      yield* play.fire(exact('Reject'), 'press');
      expect(play.root.text()).toContain('Change rejected. Nothing was written.');
      yield* play.fire(exact('Start again'), 'press');
      expect(play.root.get(exact('Stop the run'))).toBeDefined();
    }),
  ));
