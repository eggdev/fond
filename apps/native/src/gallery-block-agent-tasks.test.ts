import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { agentTasks } from '@repo/design-system/ui/native/block-agent-tasks';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

const Inner = Native.component({
  name: 'NativeTasksInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => agentTasks(h, { key: 'tasks', beatMs: 0 }),
});
const Root = Native.component({
  name: 'NativeTasksTest',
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

test('native tasks gives every task its own labelled actions and opens a pull request', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('0 running, 2 ready for review, 1 merged');
      const lunch = 'Create pull request: Let practitioners block out lunch on the rota';
      const reminder = 'Create pull request: Send a text reminder 24 hours before each visit';
      expect(play.root.get(exact(lunch))).toBeDefined();
      expect(play.root.get(exact(reminder))).toBeDefined();

      yield* play.fire(exact(lunch), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Pull request 608 open');
      yield* play.fire(exact('Merge pull request 608'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Merged as pull request 608');
    }),
  ));

test('native tasks starts a task from the draft and opens its steps', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      const draft = exact('Describe a task for the agent');
      yield* play.fire(draft, 'input', { value: 'add a cancel link to the email' });
      yield* play.fire(exact('Start'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Started: Add a cancel link to the email.');

      yield* play.fire(exact('Steps for Add a cancel link to the email'), 'press');
      expect(play.root.get(exact('Planning the change, done'))).toBeDefined();
    }),
  ));
