import { expect, test } from 'bun:test';

import { Effect, Layer, Schema, Stream } from 'effect';
import type { Scope } from 'effect';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryCalendar } from '@/src/gallery-calendar';

type Route = keyof ReturnType<typeof galleryCalendar>;
const routeOf = (route: Route) =>
  Html.component({
    name: `CalendarGalleryTest-${route}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryCalendar(h)[route](),
  });

const run = (body: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(body.pipe(Effect.scoped, Effect.provide(Layer.mergeAll(TestHost.layer()))));

type Session = { readonly root: { readonly container: Locator.Node; readonly text: () => string } };
/** The button of a day, in the calendar whose root has `data-mode="<mode>"`. */
const day = (iso: string, mode = 'single') =>
  Locator.tag('button').pipe(
    Locator.inside(Locator.attr('data-day', iso)),
    Locator.inside(Locator.attr('data-mode', mode)),
  );
const cellOf = (play: Session, iso: string, mode = 'single') =>
  Locator.get(
    play.root.container,
    Locator.attr('data-day', iso).pipe(Locator.inside(Locator.attr('data-mode', mode))),
  );
const focusedDays = (play: Session) =>
  Locator.all(play.root.container, Locator.attr('data-focused', 'true')).map(
    (node) => node.attrs?.['data-day'],
  );
const focusedButton = Locator.tag('button').pipe(
  Locator.inside(Locator.attr('data-focused', 'true')),
);
/*
 * In a browser the focused day's mount moves the focus to its button, and
 * Enter or Space on a button is a click. TestHost runs neither, so the test
 * does both; the compare run presses the real keys in Chromium.
 */
const activate = (play: HtmlPlay.HtmlPlay<null, never, never>) =>
  Effect.gen(function* () {
    yield* play.focus(focusedButton);
    yield* play.click(focusedButton);
  });
/** A key on the focused day's button, which the mount would have focused. */
const key = (play: HtmlPlay.HtmlPlay<null, never, never>, name: string, shift = false) =>
  Effect.gen(function* () {
    yield* play.focus(focusedButton);
    yield* play.press(name, { shift });
  });
/*
 * `TestHost` never runs a mount's body, and the popover kit hears Escape in a
 * mount on the document. A definition of the kit's mount name stands in for
 * it, as in gallery-popovers.test.ts.
 */
const kitDialog = Mount.makeStream(
  'TrackDialog',
  {},
  (): Stream.Stream<{ readonly _tag: 'PressedEscape' }> => Stream.empty,
);
/** The first match of a locator, as a locator. */
function firstOf(locator: Locator.Locator) {
  return Locator.make('first match', (root) => Locator.all(root, locator).slice(0, 1));
}

const captions = (play: Session) =>
  Locator.all(play.root.container, Locator.attr('role', 'status')).map((node) =>
    Locator.textOf(node),
  );

test('web calendar walks the day grid with the arrows, Page and Home/End keys and picks with Enter and Space', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(routeOf('calendar'), {});
      expect(play.root.text()).toContain('Selected: 2026-12-10');
      yield* play.click(day('2026-12-12'));
      expect(play.root.text()).toContain('Selected: 2026-12-12');
      expect(cellOf(play, '2026-12-12').attrs?.['aria-selected']).toBe('true');
      yield* key(play, 'ArrowRight');
      expect(focusedDays(play)).toEqual(['2026-12-13']);
      yield* key(play, 'ArrowDown');
      expect(focusedDays(play)).toEqual(['2026-12-20']);
      yield* key(play, 'End');
      expect(focusedDays(play)).toEqual(['2026-12-26']);
      yield* key(play, 'Home');
      expect(focusedDays(play)).toEqual(['2026-12-20']);
      yield* key(play, 'ArrowLeft');
      yield* activate(play);
      expect(play.root.text()).toContain('Selected: 2026-12-19');
      yield* key(play, 'PageDown');
      expect(focusedDays(play)).toEqual(['2027-01-19']);
      expect(captions(play)[0]).toBe('January 2027');
      yield* key(play, 'PageUp');
      expect(focusedDays(play)).toEqual(['2026-12-19']);
      expect(captions(play)[0]).toBe('December 2026');
      // November 19th is disabled (before December 3rd), so the walk stops, as react-day-picker's does.
      yield* key(play, 'PageUp');
      expect(focusedDays(play)).toEqual(['2026-12-19']);
      yield* key(play, 'ArrowUp');
      expect(focusedDays(play)).toEqual(['2026-12-12']);
      yield* activate(play);
      expect(play.root.text()).toContain('Selected: 2026-12-12');
      yield* key(play, 'PageDown', true);
      expect(focusedDays(play)).toEqual(['2027-12-12']);
      expect(captions(play)[0]).toBe('December 2027');
    }),
  ));

test('web calendar keeps a disabled day out of the selection and steps months with the nav buttons', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(routeOf('calendar'), {});
      expect(cellOf(play, '2026-12-02').attrs?.['data-disabled']).toBe('true');
      yield* play.click(day('2026-12-10'));
      expect(play.root.text()).toContain('Selected: none');
      yield* play.click(
        Locator.attr('aria-label', 'Go to the Next Month').pipe(
          Locator.inside(Locator.attr('data-mode', 'single')),
        ),
      );
      expect(captions(play)[0]).toBe('January 2027');
      yield* play.click(day('2027-01-05'));
      expect(play.root.text()).toContain('Selected: 2027-1-5');
    }),
  ));

test('web range calendar selects a start and an end, and marks the days between', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(routeOf('calendar'), {});
      yield* play.click(day('2026-12-18', 'range'));
      expect(play.root.text()).toContain('Range: 2026-12-18 to 2026-12-18');
      yield* play.click(day('2026-12-22', 'range'));
      expect(play.root.text()).toContain('Range: 2026-12-18 to 2026-12-22');
      expect(cellOf(play, '2026-12-20', 'range').attrs?.['class']).toContain('rdp-range_middle');
      expect(cellOf(play, '2026-12-22', 'range').attrs?.['class']).toContain('rdp-range_end');
    }),
  ));

test('web calendar dropdown captions change the month and the year', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(routeOf('calendar-variants'), {});
      const months = Locator.attr('aria-label', 'Choose the Month');
      const years = Locator.attr('aria-label', 'Choose the Year');
      expect(captions(play)).toContain('March 2026');
      yield* play.change(firstOf(months), '5');
      expect(captions(play)).toContain('June 2026');
      yield* play.change(firstOf(years), '2025');
      expect(captions(play)).toContain('June 2025');
    }),
  ));

test('web date picker opens its calendar in a popover and shows the picked day', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(routeOf('date-picker'), {});
      expect(Locator.all(play.root.container, Locator.attr('role', 'grid'))).toEqual([]);
      yield* play.click(Locator.text('Pick a date', { exact: true }));
      expect(Locator.all(play.root.container, Locator.attr('role', 'grid')).length).toBe(1);
      yield* play.click(day('2026-12-15'));
      expect(play.root.text()).toContain('December 15, 2026');
      expect(play.root.text()).toContain('Picked: Tue Dec 15 2026');
      yield* play.mounted(kitDialog, { _tag: 'PressedEscape' });
      const shownGrid = Locator.attr('role', 'grid').pipe(
        Locator.inside(Locator.attr('data-state', 'open')),
      );
      expect(Locator.all(play.root.container, shownGrid)).toEqual([]);
      expect(play.root.text()).toContain('December 15, 2026');
    }),
  ));

test('web date range picker picks a range by two days or a preset, and clears it', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(routeOf('date-range-picker'), {});
      // Each picker shows its label above the trigger, and the label names the trigger.
      const label = play.root.get(Locator.text('Report period', { exact: true }));
      expect(label.tag).toBe('label');
      const trigger = play.root.all(Locator.attr('id', String(label.attrs?.['for'])));
      expect(trigger.map((node) => node.tag)).toEqual(['button']);
      expect(play.root.text()).toContain('Billing period');
      yield* play.click(Locator.text('Pick a date range', { exact: true }));
      yield* play.click(day('2026-12-07', 'range'));
      yield* play.click(day('2026-12-10', 'range'));
      expect(play.root.text()).toContain('Range: 2026-12-7 to 2026-12-10');
      expect(play.root.text()).toContain('Dec 7 – 10, 2026');
      expect(
        play.root.all(Locator.attr('aria-label', 'Report period, Dec 7 – 10, 2026')),
      ).toHaveLength(1);
      yield* play.click(Locator.text('Last 7 days', { exact: true }));
      expect(play.root.text()).toContain('Range: 2026-12-9 to 2026-12-15');
      yield* play.click(Locator.text('Clear', { exact: true }));
      expect(play.root.text()).toContain('Range: none to none');
    }),
  ));

test('web time picker toggles the period and clamps typed hours and minutes', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(routeOf('time-picker'), {});
      const first = (label: string) => firstOf(Locator.attr('aria-label', label));
      yield* play.click(firstOf(Locator.text('PM', { exact: true })));
      expect(play.root.text()).toContain('Last: 00:00');
      yield* play.type(first('Hours'), '7');
      expect(play.root.text()).toContain('Last: 07:00');
      yield* play.type(first('Minutes'), '45');
      expect(play.root.text()).toContain('Last: 07:45');
      yield* play.type(first('Hours'), '99');
      expect(play.root.text()).toContain('Last: 00:45');
      yield* play.type(first('Minutes'), '-5');
      expect(play.root.text()).toContain('Last: 00:00');
    }),
  ));
