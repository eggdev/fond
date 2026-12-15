import { expect, test } from 'bun:test';

import * as TaskList from '@repo/design-system/ui/web/task-list';
import * as TaskRows from '@repo/design-system/ui/web/task-rows';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryTasks } from '@/src/gallery-tasks';

const Root = (name: 'task-list' | 'task-rows') =>
  Html.component({
    name: `GalleryTasks-${name}`,
    model: Schema.Null,
    message: UiSchema.TaggedEnum({}),
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryTasks(h)[name](),
  });

const Quick = Html.component({
  name: 'QuickTasks',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.div.children(
      TaskList.taskList(h, { key: 'quick', tasks: ['One', 'Two'], startDelayMs: 5, stepMs: 20 }),
      TaskRows.taskRows(h, { key: 'rows', tickMs: 15 }),
    ),
});

const Single = Html.component({
  name: 'SingleRows',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => TaskRows.taskRows(h, { key: 'single' }),
});

const run = (effect: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(effect).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

test('web gallery exposes task-list and task-rows', () =>
  run(
    Effect.gen(function* () {
      const Probe = Html.component({
        name: 'TaskKeys',
        model: Schema.Null,
        message: UiSchema.TaggedEnum({}),
      }).make({
        init: () => null,
        update: {},
        view: (h) => h.div.children(Object.keys(galleryTasks(h)).join(',')),
      });
      const play = yield* HtmlPlay.make(Probe, {});
      expect(play.root.text()).toBe('task-list,task-rows');
    }),
  ));

test('web task list shows its plan and folds away from the header', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Root('task-list'), {});
      expect(play.root.text()).toContain('0/5');
      expect(play.root.text()).toContain('Scaffold the project structure');
      const toggle = HtmlLocator.role('button', { name: /^To-dos/u });
      expect(play.root.get(toggle).attrs?.['aria-expanded']).toBe('true');
      yield* play.click(toggle);
      expect(play.root.get(toggle).attrs?.['aria-expanded']).toBe('false');
      expect(play.root.text()).not.toContain('Scaffold the project structure');
      yield* play.click(toggle);
      expect(play.root.text()).toContain('Polish the landing page');
    }),
  ));

test('web task list works through its tasks and counts them', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Quick, {});
      yield* TestClock.adjust(10);
      expect(play.root.text()).toContain('0/2');
      expect(
        play.root
          .all(HtmlLocator.role('listitem'))
          .some((li) => li.attrs?.['aria-current'] === 'step'),
      ).toBe(true);
      yield* TestClock.adjust(250);
      expect(play.root.text()).toContain('2/2');
      expect(
        play.root.all(HtmlLocator.role('img', { name: 'Done' })).length,
      ).toBeGreaterThanOrEqual(2);
    }),
  ));

test('web task rows expand to their detail steps', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Single, {});
      expect(play.root.text()).toContain('Verified vendor records');
      expect(play.root.text()).not.toContain('Matched tax and contact IDs');
      const row = HtmlLocator.role('button', { name: /Verified vendor records/u });
      expect(play.root.get(row).attrs?.['aria-expanded']).toBe('false');
      yield* play.click(row);
      expect(play.root.get(row).attrs?.['aria-expanded']).toBe('true');
      expect(play.root.text()).toContain('Matched tax and contact IDs');
    }),
  ));

test('web task rows automatically recover after failure', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Quick, {});
      yield* TestClock.adjust(400);
      expect(play.root.text()).toContain('Draft supplier emails');
      expect(play.root.all(HtmlLocator.role('img', { name: 'Completed' })).length).toBe(2);
    }),
  ));

test('web standalone rows show sub rows and status', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Root('task-rows'), {});
      expect(play.root.text()).toContain('Wrote the digest');
      expect(play.root.text()).toContain('Queued the send');
      expect(
        play.root.all(HtmlLocator.role('img', { name: 'Failed' })).length,
      ).toBeGreaterThanOrEqual(1);
      expect(
        play.root.all(HtmlLocator.role('img', { name: 'In progress' })).length,
      ).toBeGreaterThanOrEqual(1);
    }),
  ));

test('web keeps manual expansion, filters completed rows and retries the failed task', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Quick, {});
      const hideButton = HtmlLocator.role('button', { name: 'Hide completed tasks' });
      expect(play.root.get(hideButton).attrs?.['aria-pressed']).toBe('false');
      yield* play.click(hideButton);
      expect(play.root.text()).not.toContain('Verified vendor records');
      const showButton = HtmlLocator.role('button', { name: 'Show completed tasks' });
      expect(play.root.get(showButton).attrs?.['aria-pressed']).toBe('true');
      yield* play.click(showButton);
      expect(play.root.text()).toContain('Verified vendor records');
      yield* TestClock.adjust(30);
      expect(play.root.text()).toContain('Reading POS export');
      yield* play.click(HtmlLocator.role('button', { name: /Build reorder task list/u }));
      expect(play.root.text()).not.toContain('Reading POS export');
      yield* TestClock.adjust(15);
      expect(play.root.text()).toContain('Failed');
      yield* play.click(HtmlLocator.role('button', { name: /Draft supplier emails/u }));
      expect(play.root.text()).toContain('Cone supplier follow-up');
      yield* play.click(HtmlLocator.role('button', { name: 'Retry task' }));
      expect(play.root.text()).not.toContain('Failed');
      expect(play.root.text()).not.toContain('Retry task');
      expect(play.root.text()).toContain('Cone supplier follow-up');
    }),
  ));
