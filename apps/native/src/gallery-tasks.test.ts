import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as TaskList from '@repo/design-system/ui/native/task-list';
import * as TaskRows from '@repo/design-system/ui/native/task-rows';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryTasks } from '@/src/gallery-tasks';

type Name = 'task-list' | 'task-rows' | 'quick' | 'single';

const Root = (name: Name) => {
  const Inner = Native.component({
    name: `TasksInner-${name}`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => {
      if (name === 'single') {
        return TaskRows.taskRows(h, { key: 'single' });
      }
      if (name === 'quick') {
        return h.view.children(
          TaskList.taskList(h, {
            key: 'quick',
            tasks: ['One', 'Two'],
            startDelayMs: 5,
            stepMs: 20,
          }),
          TaskRows.taskRows(h, { key: 'rows', tickMs: 15 }),
        );
      }
      return galleryTasks(h)[name]();
    },
  });
  return Native.component({
    name: `TasksRoot-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
  });
};

const labelled = (label: string | RegExp) =>
  Locator.make(String(label), (root) =>
    Locator.elements(root).filter((node) => {
      const value = node.props?.['accessibilityLabel'];
      return (
        typeof value === 'string' &&
        (typeof label === 'string' ? value === label : label.test(value))
      );
    }),
  );

const run = (
  effect: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost | TestDevice.TestDevice>,
) =>
  Effect.runPromise(
    effect.pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'), TestClock.layer())),
    ) as Effect.Effect<void>,
  );

test('native gallery exposes task-list and task-rows', () =>
  run(
    Effect.gen(function* () {
      const Probe = Native.component({
        name: 'TaskKeys',
        model: Schema.Null,
        message: Schema.Never,
        reads: Theme.nativeThemeReads,
      }).make({
        init: () => null,
        update: {},
        view: (h) => h.text.children(Object.keys(galleryTasks(h)).join(',')),
      });
      const Wrapper = Native.component({
        name: 'TaskKeysRoot',
        model: Schema.Null,
        message: Schema.Never,
      }).make({
        init: () => null,
        update: {},
        view: (h) => Theme.NativeThemeProvider(h, { view: () => Probe(h, {}) }),
      });
      const play = yield* Play.make(Wrapper, {});
      expect(play.root.text()).toBe('task-list,task-rows');
    }),
  ));

test('native task list shows its plan and folds away from the header', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root('task-list'), {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('0/5');
      expect(play.root.text()).toContain('Scaffold the project structure');
      const toggle = labelled('Toggle to-dos');
      expect(play.root.get(toggle).props?.['accessibilityRole']).toBe('button');
      expect(play.root.get(toggle).props?.['accessibilityState']).toEqual({ expanded: true });
      yield* play.fire(toggle, 'press', {});
      yield* TestHost.settle;
      expect(play.root.get(toggle).props?.['accessibilityState']).toEqual({ expanded: false });
      expect(play.root.text()).not.toContain('Scaffold the project structure');
      yield* play.fire(toggle, 'press', {});
      yield* TestHost.settle;
      expect(play.root.get(toggle).props?.['accessibilityState']).toEqual({ expanded: true });
      expect(play.root.text()).toContain('Polish the landing page');
    }),
  ));

test('native task list works through its tasks and counts them', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root('quick'), {});
      yield* TestClock.adjust(250);
      yield* TestHost.settle;
      expect(play.root.text()).toContain('2/2');
      expect(play.root.all(labelled('Done')).length).toBeGreaterThanOrEqual(2);
    }),
  ));

test('native task rows expand to their detail steps', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root('single'), {});
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Matched tax and contact IDs');
      const row = labelled(/^Verified vendor records/u);
      yield* play.fire(row, 'press', {});
      yield* TestHost.settle;
      expect(play.root.get(row).props?.['accessibilityState']).toEqual({ expanded: true });
      expect(play.root.text()).toContain('Matched tax and contact IDs');
    }),
  ));

test('native standalone rows show sub rows and status', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root('task-rows'), {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Wrote the digest');
      expect(play.root.all(labelled('Failed')).length).toBeGreaterThanOrEqual(1);
      expect(play.root.all(labelled('In progress')).length).toBeGreaterThanOrEqual(1);
    }),
  ));

test('native keeps manual expansion, filters completed rows and retries the failed task', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root('quick'), {});
      yield* play.fire(labelled('Hide completed tasks'), 'press', {});
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Verified vendor records');
      yield* play.fire(labelled('Show completed tasks'), 'press', {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Verified vendor records');
      yield* TestClock.adjust(30);
      expect(play.root.text()).toContain('Reading POS export');
      yield* play.fire(labelled(/Build reorder task list/u), 'press', {});
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Reading POS export');
      yield* TestClock.adjust(15);
      expect(play.root.text()).toContain('Failed');
      yield* play.fire(labelled(/Draft supplier emails/u), 'press', {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Cone supplier follow-up');
      yield* play.fire(labelled('Retry task'), 'press', {});
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Failed');
      expect(play.root.text()).not.toContain('Retry task');
      expect(play.root.text()).toContain('Cone supplier follow-up');
    }),
  ));
