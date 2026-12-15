import { expect, test } from 'bun:test';

import { sampleIssues } from '@repo/design-system/fixtures/issue-tracker';
import { blockIssueTracker } from '@repo/design-system/ui/web/block-issue-tracker';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBlockIssueTracker } from '@/src/gallery-block-issue-tracker';

const Demo = Html.component({
  name: 'BlockIssueTrackerTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockIssueTracker(h)['block-issue-tracker'](),
});

/** A primary click with modifier keys, as the browser sends it. */
const clickWith = (keys: { readonly ctrl?: boolean }) => ({
  button: 0,
  x: 0,
  y: 0,
  shift: false,
  ctrl: keys.ctrl ?? false,
  alt: false,
  meta: false,
  pointerId: 1,
  pointerType: 'mouse' as const,
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

test('web issue tracker lists the issues and opens one on press', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      const table = play.root.get(HtmlLocator.role('table', { name: 'Cycle 24 issues' }));
      expect(table).toBeDefined();
      expect(play.root.text()).toContain('Urgent priority');
      expect(play.root.text()).toContain('ENG-142');
      expect(play.root.text()).toContain('In review');
      yield* play.expect(HtmlLocator.role('img', { name: 'Assigned to Maya Chen' })).toExist();
      expect(play.root.text()).toContain('Unassigned');

      const link = HtmlLocator.role('link', { name: 'Fix sidebar scroll on mobile' });
      expect(play.root.get(link).attrs?.['href']).toBe('#issue-ENG-141');
      yield* play.fire(link, 'click', clickWith({ ctrl: true }));
      yield* play.expectIgnored();
      expect(play.root.text()).not.toContain('Opened ENG-141');
      yield* play.fire(link, 'click', clickWith({}));
      expect(play.root.text()).toContain('Opened ENG-141');
    }),
  ));

test('web issue tracker offers Create issue when the cycle is empty', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('No issues in this cycle yet.');
      yield* play.click(HtmlLocator.role('button', { name: 'Create issue' }));
      yield* TestClock.adjust('700 millis');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('No issues in this cycle yet.');
      expect(
        Locator.all(play.root.container, HtmlLocator.role('table', { name: 'Cycle 24 issues' }))
          .length,
      ).toBe(2);
    }),
  ));

test('web issue tracker shows loading, an error that retries, and empty', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(Locator.all(play.root.container, Locator.attr('aria-busy', 'true')).length).toBe(1);
      expect(play.root.text()).toContain('No issues in this cycle yet.');
      expect(play.root.text()).toContain('Could not load the issues.');

      yield* play.click(HtmlLocator.role('button', { name: 'Try again' }));
      expect(Locator.all(play.root.container, Locator.attr('aria-busy', 'true')).length).toBe(2);
      yield* TestClock.adjust('700 millis');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Could not load the issues.');
      expect(Locator.all(play.root.container, HtmlLocator.role('table')).length).toBe(3);
    }),
  ));

const Failed = Html.component({
  name: 'BlockIssueTrackerFailedTest',
  model: Schema.Struct({ retries: Schema.Number }),
  message: UiSchema.TaggedEnum({ Retried: {} }),
}).make({
  init: () => ({ retries: 0 }),
  update: { Retried: ($) => $.evolve({ retries: $.model.retries + 1 }) },
  view: (h, model) =>
    h.div.children(
      blockIssueTracker(h, {
        label: 'Cycle 24 issues',
        issues: sampleIssues,
        emptyMessage: 'No issues in this cycle yet.',
        status: 'error',
        onRetry: { _tag: 'Retried' },
      }),
      h.p.children(`Retries: ${model.retries}`),
    ),
});

test('web issue tracker names a load error with no message and retries it', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Failed, {});
      yield* play.expect(HtmlLocator.role('alert')).toExist();
      expect(play.root.text()).toContain('The issues could not load. Try again.');
      yield* play.click(HtmlLocator.role('button', { name: 'Try again' }));
      expect(play.root.text()).toContain('Retries: 1');
    }),
  ));

const Offline = Html.component({
  name: 'BlockIssueTrackerOfflineTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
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

test('web issue tracker with no retry names another next step', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Offline, {});
      expect(play.root.text()).toContain(
        'The issues could not load. Check your connection, then open this page again.',
      );
      expect(Locator.all(play.root.container, HtmlLocator.role('button')).length).toBe(0);
    }),
  ));
