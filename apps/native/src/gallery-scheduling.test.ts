import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryScheduling } from '@/src/gallery-scheduling';

type Name = 'event-calendar' | 'gantt-chart';

const route = (name: Name) => {
  const Inner = Native.component({
    name: `NativeGallerySchedulingInner-${name}`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({ init: () => null, update: {}, view: (h) => galleryScheduling(h)[name]() });
  return Native.component({
    name: `NativeGallerySchedulingRoot-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
  });
};

/** The icon buttons can link, so the body asks for a router that these tests never use. */
const run = <A, R>(
  body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost | TestDevice.TestDevice | R>,
) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ) as Effect.Effect<A, unknown, never>,
  );

const labelled = (label: string | RegExp) =>
  Locator.make(String(label), (root) =>
    Locator.elements(root).filter((node) => {
      const name = node.props?.['accessibilityLabel'];
      return (
        typeof name === 'string' && (typeof label === 'string' ? name === label : label.test(name))
      );
    }),
  );
const first = (label: string | RegExp) =>
  Locator.make(`first ${String(label)}`, (root) => Locator.all(root, labelled(label)).slice(0, 1));
const selectedOf = (node: Locator.Node) => {
  const state = node.props?.['accessibilityState'];
  return typeof state === 'object' && state !== null && 'selected' in state
    ? state.selected
    : undefined;
};
const title = Locator.make('toolbar title', (root) =>
  Locator.elements(root)
    .filter((node) => node.props?.['accessibilityLiveRegion'] === 'polite')
    .slice(0, 1),
);

test('native event calendar switches views and steps through ranges', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('event-calendar'), {});
      yield* TestHost.settle;
      expect(play.root.get(labelled('Team calendar')).props?.['accessibilityLabel']).toBe(
        'Team calendar',
      );
      expect(selectedOf(play.root.get(labelled('Week')))).toBe(true);
      expect(play.root.text()).toContain('Team stand-up');
      expect(play.root.text()).toContain('All day');
      expect(play.root.text()).not.toContain('Quarterly review');

      const week = Locator.textOf(play.root.get(title));
      yield* play.fire(labelled('Next'), 'press', {});
      yield* TestHost.settle;
      expect(Locator.textOf(play.root.get(title))).not.toBe(week);
      yield* play.fire(labelled('Today'), 'press', {});
      yield* TestHost.settle;
      expect(Locator.textOf(play.root.get(title))).toBe(week);

      yield* play.fire(labelled('Agenda'), 'press', {});
      yield* TestHost.settle;
      expect(selectedOf(play.root.get(labelled('Agenda')))).toBe(true);
      expect(selectedOf(play.root.get(labelled('Week')))).toBe(false);
      expect(play.root.text()).toContain('Quarterly review');

      yield* play.fire(labelled('Month'), 'press', {});
      yield* TestHost.settle;
      expect(play.root.all(labelled(/^Open /u))).toHaveLength(42);
      const month = Locator.textOf(play.root.get(title));
      yield* play.fire(labelled('Previous'), 'press', {});
      yield* TestHost.settle;
      expect(Locator.textOf(play.root.get(title))).not.toBe(month);
    }),
  ));

test('native event calendar inspects an event, opens a day and creates an event', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('event-calendar'), {});
      yield* TestHost.settle;
      const review = labelled(/^Design review, /u);
      expect(play.root.all(labelled(/^Details of /u))).toHaveLength(0);
      yield* play.fire(review, 'press', {});
      yield* TestHost.settle;
      expect(selectedOf(play.root.get(review))).toBe(true);
      expect(Locator.textOf(play.root.get(labelled('Details of Design review')))).toContain(
        '2:00 PM - 3:00 PM',
      );
      yield* play.fire(labelled('Close'), 'press', {});
      yield* TestHost.settle;
      expect(play.root.all(labelled(/^Details of /u))).toHaveLength(0);

      yield* play.fire(labelled('Add event'), 'press', {});
      yield* TestHost.settle;
      expect(selectedOf(play.root.get(labelled(/^New event, 9:00 AM - 10:00 AM/u)))).toBe(true);
      expect(play.root.get(labelled('Details of New event'))).toBeDefined();

      yield* play.fire(labelled('Month'), 'press', {});
      yield* play.fire(first(/^Open /u), 'press', {});
      yield* TestHost.settle;
      expect(selectedOf(play.root.get(labelled('Day')))).toBe(true);
    }),
  ));

test('native gantt chart draws task bars, switches scale and zooms', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('gantt-chart'), {});
      yield* TestHost.settle;
      expect(selectedOf(play.root.get(labelled('Month')))).toBe(true);
      for (const name of ['Project brief', 'Visual design', 'Front end', 'Back end']) {
        expect(play.root.get(labelled(name))).toBeDefined();
      }
      expect(play.root.get(labelled(/^Front end, .*, 10% complete$/u))).toBeDefined();
      expect(
        play.root.get(labelled(/^Build, .*, \d+% complete$/u)).props?.['accessibilityRole'],
      ).toBe('image');

      yield* play.fire(labelled('Zoom out'), 'press', {});
      yield* TestHost.settle;
      expect(selectedOf(play.root.get(labelled('Quarter')))).toBe(true);
      yield* play.fire(labelled('Zoom in'), 'press', {});
      yield* play.fire(labelled('Zoom in'), 'press', {});
      yield* TestHost.settle;
      expect(selectedOf(play.root.get(labelled('Week')))).toBe(true);
      yield* play.fire(labelled('Year'), 'press', {});
      yield* TestHost.settle;
      expect(selectedOf(play.root.get(labelled('Year')))).toBe(true);
      expect(play.root.get(labelled('Zoom out')).props?.['accessibilityState']).toMatchObject({
        disabled: true,
      });

      const scale = Locator.textOf(play.root.get(title));
      yield* play.fire(labelled('Next'), 'press', {});
      yield* TestHost.settle;
      expect(Locator.textOf(play.root.get(title))).not.toBe(scale);
    }),
  ));

test('native gantt chart selects a task and folds a group', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('gantt-chart'), {});
      yield* TestHost.settle;
      yield* play.fire(labelled('Front end'), 'press', {});
      yield* TestHost.settle;
      expect(selectedOf(play.root.get(labelled('Front end')))).toBe(true);
      expect(Locator.textOf(play.root.get(labelled('Details of Front end')))).toContain(
        '10% complete',
      );
      yield* play.fire(labelled('Close'), 'press', {});
      yield* TestHost.settle;
      expect(play.root.all(labelled(/^Details of /u))).toHaveLength(0);

      yield* play.fire(labelled('Collapse Build'), 'press', {});
      yield* TestHost.settle;
      expect(play.root.get(labelled('Expand Build')).props?.['accessibilityState']).toMatchObject({
        expanded: false,
      });
      expect(play.root.all(labelled('Front end'))).toHaveLength(0);
      expect(play.root.all(labelled(/^Back end, /u))).toHaveLength(0);
      yield* play.fire(labelled('Expand Build'), 'press', {});
      yield* TestHost.settle;
      expect(play.root.get(labelled('Front end'))).toBeDefined();
    }),
  ));
