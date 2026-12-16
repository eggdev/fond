import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { sampleIssues } from '@repo/design-system/fixtures/issue-tracker';
import { blockIssueTracker } from '@repo/design-system/ui/native/block-issue-tracker';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockIssueTracker } from '@/src/gallery-block-issue-tracker';

const Inner = Native.component({
  name: 'NativeIssueTrackerInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockIssueTracker(h)['block-issue-tracker'](),
});

const Root = Native.component({
  name: 'NativeIssueTrackerTest',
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

const run = (body: Effect.Effect<void, unknown, never>) => Effect.runPromise(body);
const layers = Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'));

test('native issue tracker reads each row as one sentence and opens it on press', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.get(labelled('Cycle 24 issues'))?.props?.['accessibilityRole']).toBe('list');
      expect(
        play.root.get(
          labelled(
            'ENG-142, Implement OAuth2 flow, Urgent priority, In progress, Assigned to Maya Chen',
          ),
        ),
      ).toBeDefined();
      expect(
        play.root.get(
          labelled('ENG-137, Refactor auth middleware, Low priority, Todo, Unassigned'),
        ),
      ).toBeDefined();

      const row = play.root.get(labelled('ENG-141'));
      expect(row?.props?.['accessibilityRole']).toBe('link');
      yield* play.fire(labelled('ENG-141'), 'press');
      expect(play.root.text()).toContain('Opened ENG-141');
    }).pipe(Effect.scoped, Effect.provide(layers)),
  ));

test('native issue tracker offers Create issue when the cycle is empty', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('No issues in this cycle yet.');
      yield* play.fire(labelled('Create issue'), 'press');
      yield* TestClock.adjust('700 millis');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('No issues in this cycle yet.');
    }).pipe(Effect.scoped, Effect.provide(layers)),
  ));

test('native issue tracker shows loading, an error that retries, and empty', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(
        play.root.get(labelled('Loading issues'))?.props?.['accessibilityState'],
      ).toMatchObject({
        busy: true,
      });
      expect(play.root.text()).toContain('No issues in this cycle yet.');
      expect(play.root.text()).toContain('Could not load the issues.');

      yield* play.fire(labelled('Try again'), 'press');
      yield* TestClock.adjust('700 millis');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Could not load the issues.');
      expect(Locator.all(play.root.container, labelled('Cycle 24 issues')).length).toBe(2);
    }).pipe(Effect.scoped, Effect.provide(layers)),
  ));

const FailedInner = Native.component({
  name: 'NativeIssueTrackerFailedInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ retries: Schema.Number }),
  message: UiSchema.TaggedEnum({ Retried: {} }),
}).make({
  init: () => ({ retries: 0 }),
  update: { Retried: ($) => $.evolve({ retries: $.model.retries + 1 }) },
  view: (h, model) =>
    h.view.children(
      blockIssueTracker(h, {
        label: 'Cycle 24 issues',
        issues: sampleIssues,
        emptyMessage: 'No issues in this cycle yet.',
        status: 'error',
        onRetry: { _tag: 'Retried' },
      }),
      h.text.children(`Retries: ${model.retries}`),
    ),
});

const Failed = Native.component({
  name: 'NativeIssueTrackerFailedTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => FailedInner(h, {}) }),
});

test('native issue tracker names a load error with no message and retries it', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Failed, {});
      expect(play.root.text()).toContain('The issues could not load. Try again.');
      yield* play.fire(labelled('Try again'), 'press');
      expect(play.root.text()).toContain('Retries: 1');
    }).pipe(Effect.scoped, Effect.provide(layers)),
  ));

const OfflineInner = Native.component({
  name: 'NativeIssueTrackerOfflineInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    blockIssueTracker(h, {
      label: 'Cycle 24 issues',
      issues: sampleIssues,
      emptyMessage: 'No issues in this cycle yet.',
      status: 'error',
    }),
});

const Offline = Native.component({
  name: 'NativeIssueTrackerOfflineTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => OfflineInner(h, {}) }),
});

test('native issue tracker with no retry names another next step', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Offline, {});
      expect(play.root.text()).toContain(
        'The issues could not load. Check your connection, then open this page again.',
      );
      expect(play.root.text()).not.toContain('Try again');
    }).pipe(Effect.scoped, Effect.provide(layers)),
  ));
