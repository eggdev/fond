import { expect, test } from 'bun:test';

import { ganttChart } from '@repo/design-system/ui/web/gantt-chart';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryScheduling } from '@/src/gallery-scheduling';

const route = (name: 'event-calendar' | 'gantt-chart') =>
  Html.component({
    name: `GallerySchedulingTest-${name}`,
    model: Schema.Null,
    message: UiSchema.TaggedEnum({}),
  }).make({ init: () => null, update: {}, view: (h) => galleryScheduling(h)[name]() });

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });
const pressed = (
  play: { readonly root: { get: (locator: Locator.Locator) => Locator.Node } },
  name: string,
) => play.root.get(button(name)).attrs?.['aria-pressed'];
const firstDay = Locator.make('first day number', (root) =>
  Locator.elements(root)
    .filter((node) => String(node.attrs?.['aria-label']).startsWith('Open '))
    .slice(0, 1),
);
const title = Locator.make('toolbar title', (root) =>
  Locator.elements(root)
    .filter((node) => node.attrs?.['aria-live'] === 'polite')
    .slice(0, 1),
);

test('web event calendar switches views and steps through ranges', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('event-calendar'), {});
      expect(play.root.get(HtmlLocator.role('region', { name: 'Team calendar' }))).toBeDefined();
      expect(pressed(play, 'Week')).toBe('true');
      expect(play.root.text()).toContain('Team stand-up');
      expect(play.root.text()).toContain('All day');
      expect(play.root.text()).not.toContain('Quarterly review');

      const week = Locator.textOf(play.root.get(title));
      yield* play.click(button('Next'));
      expect(Locator.textOf(play.root.get(title))).not.toBe(week);
      yield* play.click(button('Today'));
      expect(Locator.textOf(play.root.get(title))).toBe(week);

      yield* play.click(button('Agenda'));
      expect(pressed(play, 'Agenda')).toBe('true');
      expect(pressed(play, 'Week')).toBe('false');
      expect(play.root.text()).toContain('Quarterly review');

      yield* play.click(button('Month'));
      expect(play.root.all(HtmlLocator.role('gridcell')).length).toBe(42);
      const month = Locator.textOf(play.root.get(title));
      yield* play.click(button('Previous'));
      expect(Locator.textOf(play.root.get(title))).not.toBe(month);

      yield* play.click(button('Day'));
      expect(play.root.all(HtmlLocator.role('columnheader'))).toHaveLength(0);
      expect(play.root.all(HtmlLocator.role('group', { name: /\d{4}$/u }))).toHaveLength(1);
    }),
  ));

test('web event calendar inspects an event, opens a day and creates an event', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('event-calendar'), {});
      const review = button(/^Design review, /u);
      expect(play.root.all(HtmlLocator.role('status'))).toHaveLength(0);
      yield* play.click(review);
      expect(play.root.get(review).attrs?.['aria-pressed']).toBe('true');
      const panel = play.root.get(HtmlLocator.role('status', { name: 'Details of Design review' }));
      expect(Locator.textOf(panel)).toContain('2:00 PM - 3:00 PM');
      yield* play.click(button('Close'));
      expect(play.root.all(HtmlLocator.role('status'))).toHaveLength(0);

      yield* play.click(button('Add event'));
      expect(play.root.text()).toContain('New event');
      expect(play.root.get(button(/^New event, 9:00 AM - 10:00 AM/u)).attrs?.['aria-pressed']).toBe(
        'true',
      );
      expect(
        play.root.get(HtmlLocator.role('status', { name: 'Details of New event' })),
      ).toBeDefined();
      // A second press proposes a second event with its own id, so both rows draw.
      yield* play.click(button('Add event'));
      expect(play.root.all(button(/^New event, 9:00 AM - 10:00 AM/u))).toHaveLength(2);

      yield* play.click(button('Month'));
      yield* play.click(firstDay);
      expect(pressed(play, 'Day')).toBe('true');
    }),
  ));

test('web gantt chart draws task bars, switches scale and zooms', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('gantt-chart'), {});
      expect(pressed(play, 'Month')).toBe('true');
      for (const name of ['Project brief', 'Visual design', 'Front end', 'Back end']) {
        expect(play.root.get(button(name))).toBeDefined();
      }
      expect(play.root.get(button(/^Front end, .*, 10% complete$/u))).toBeDefined();
      expect(
        play.root.get(HtmlLocator.role('img', { name: /^Build, .*, \d+% complete$/u })),
      ).toBeDefined();

      yield* play.click(button('Zoom out'));
      expect(pressed(play, 'Quarter')).toBe('true');
      yield* play.click(button('Zoom in'));
      yield* play.click(button('Zoom in'));
      expect(pressed(play, 'Week')).toBe('true');
      yield* play.click(button('Year'));
      expect(pressed(play, 'Year')).toBe('true');
      expect(play.root.get(button('Zoom out')).attrs?.['disabled']).toBeDefined();

      const scale = Locator.textOf(play.root.get(title));
      yield* play.click(button('Next'));
      expect(Locator.textOf(play.root.get(title))).not.toBe(scale);
    }),
  ));

test('web gantt chart selects a task and folds a group', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('gantt-chart'), {});
      yield* play.click(button('Front end'));
      expect(play.root.get(button('Front end')).attrs?.['aria-pressed']).toBe('true');
      const panel = play.root.get(HtmlLocator.role('status', { name: 'Details of Front end' }));
      expect(Locator.textOf(panel)).toContain('10% complete');
      yield* play.click(button('Close'));
      expect(play.root.all(HtmlLocator.role('status'))).toHaveLength(0);

      const fold = button('Collapse Build');
      expect(play.root.get(fold).attrs?.['aria-expanded']).toBe('true');
      yield* play.click(fold);
      expect(play.root.get(button('Expand Build')).attrs?.['aria-expanded']).toBe('false');
      expect(play.root.all(button('Front end'))).toHaveLength(0);
      expect(play.root.all(button(/^Back end, /u))).toHaveLength(0);
      yield* play.click(button('Expand Build'));
      expect(play.root.get(button('Front end'))).toBeDefined();
    }),
  ));

const EmptyPlan = Html.component({
  name: 'GalleryGanttEmptyTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    ganttChart(h, {
      key: 'empty-plan',
      today: 0,
      tasks: [],
      label: 'Project plan',
      emptyAction: { label: 'Add a task', onPress: () => {} },
    }),
});

test('web gantt chart says why it is empty and offers the next step', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(EmptyPlan, {});
      expect(play.root.text()).toContain('No tasks yet');
      expect(play.root.text()).toContain('Tasks you add appear here on the timeline.');
      expect(play.root.all(button('Add a task'))).toHaveLength(1);
    }),
  ));
