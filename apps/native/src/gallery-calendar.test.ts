import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryCalendar } from '@/src/gallery-calendar';

type Route = keyof ReturnType<typeof galleryCalendar>;
const root = (route: Route) => {
  const Samples = Native.component({
    name: `Calendar${route}`,
    model: Schema.Null,
    message: Schema.Never,
    reads: Theme.nativeThemeReads,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryCalendar(h)[route](),
  });
  return Native.component({
    name: `Calendar${route}Root`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Samples(h, {}) }),
  });
};

/** Every element with this accessibility label. */
const labelled = (label: string) =>
  Locator.make(label, (node) =>
    Locator.elements(node).filter((el) => el.props?.['accessibilityLabel'] === label),
  );
/** The nth element with this accessibility label: the calendar route draws December twice. */
const nth = (label: string, index: number) =>
  Locator.make(`${label} #${index}`, (node) =>
    Locator.all(node, labelled(label)).slice(index, index + 1),
  );
const backdrop = Locator.make('backdrop', (node) =>
  Locator.elements(node).filter(
    (el) => el.props?.['accessible'] === false && el.props?.['focusable'] !== undefined,
  ),
);
const modals = (play: { readonly root: { readonly container: Locator.Node } }) =>
  Locator.tag('modal').all(play.root.container);
/** The texts on screen that hold this text. */
const texts = (play: { readonly root: { readonly container: Locator.Node } }, text: string) =>
  Locator.all(play.root.container, Locator.text(text)).map((node) => Locator.textOf(node));
const provide = Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')));
const run = (effect: Effect.Effect<void, unknown, never>) => Effect.runPromise(effect);

test('native calendar selects a pressed day and steps months with the nav buttons', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(root('calendar'), {});
      yield* TestHost.settle;
      yield* play.expect(Locator.text('Selected: 2026-12-10')).toExist();
      const twelfth = nth('Saturday, December 12th, 2026', 0);
      yield* play.fire(twelfth, 'press');
      yield* play.expect(Locator.text('Selected: 2026-12-12')).toExist();
      // react-day-picker's label names the selected day as selected.
      const picked = play.root.get(nth('Saturday, December 12th, 2026, selected', 0));
      expect(picked.props?.['accessibilityState']).toMatchObject({ selected: true });
      // December 2nd is before the 3rd, so it is disabled and a press changes nothing.
      const second = nth('Wednesday, December 2nd, 2026', 0);
      expect(play.root.get(second).props?.['accessibilityState']).toMatchObject({ disabled: true });
      yield* play.fire(nth('Go to the Next Month', 0), 'press');
      yield* play.expect(Locator.text('January 2027')).toExist();
      yield* play.fire(nth('Tuesday, January 5th, 2027', 0), 'press');
      yield* play.expect(Locator.text('Selected: 2027-1-5')).toExist();
      yield* play.fire(nth('Go to the Previous Month', 0), 'press');
      yield* play.fire(nth('Go to the Previous Month', 0), 'press');
      yield* play.expect(Locator.text('November 2026')).toExist();
    }).pipe(Effect.scoped, provide),
  );
});

test('native range calendar selects a start and an end', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(root('calendar'), {});
      yield* TestHost.settle;
      yield* play.fire(nth('Friday, December 18th, 2026', 1), 'press');
      yield* play.expect(Locator.text('Range: 2026-12-18 to 2026-12-18')).toExist();
      yield* play.fire(nth('Tuesday, December 22nd, 2026', 1), 'press');
      expect(texts(play, 'Range: 2026-12-18 to 2026-12-22')).toEqual([
        'Range: 2026-12-18 to 2026-12-22',
      ]);
    }).pipe(Effect.scoped, provide),
  );
});

test('native date picker opens a modal, shows the pick on its trigger and dismisses on a backdrop tap and on Back', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(root('date-picker'), {});
      yield* TestHost.settle;
      expect(modals(play)).toHaveLength(0);
      yield* play.fire(labelled('Pick a date'), 'press');
      expect(modals(play)).toHaveLength(1);
      expect(play.root.get(labelled('Pick a date')).props?.['accessibilityState']).toMatchObject({
        expanded: true,
      });
      yield* play.fire(labelled('Thursday, December 10th, 2026'), 'press');
      // The pick stays open, as the original's popover does; the trigger shows it.
      expect(modals(play)).toHaveLength(1);
      yield* play.expect(Locator.text('December 10, 2026')).toExist();
      yield* play.expect(Locator.text('Picked: Thu Dec 10 2026')).toExist();
      yield* play.fire(backdrop, 'press');
      expect(modals(play)).toHaveLength(0);
      yield* play.fire(labelled('December 10, 2026'), 'press');
      expect(modals(play)).toHaveLength(1);
      yield* play.fire(Locator.tag('modal'), 'requestClose');
      expect(modals(play)).toHaveLength(0);
      // The locked picker does not open.
      const locked = yield* Effect.exit(play.fire(labelled('Locked'), 'press'));
      expect(locked._tag).toBe('Failure');
      expect(modals(play)).toHaveLength(0);
    }).pipe(Effect.scoped, provide),
  );
});

test('native date range picker picks a range by two days or a preset', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(root('date-range-picker'), {});
      yield* TestHost.settle;
      // Each picker shows its label above the trigger.
      yield* play.expect(Locator.text('Report period')).toExist();
      yield* play.expect(Locator.text('Billing period')).toExist();
      yield* play.fire(labelled('Report period, Pick a date range'), 'press');
      yield* play.fire(labelled('Monday, December 7th, 2026'), 'press');
      yield* play.fire(labelled('Thursday, December 10th, 2026'), 'press');
      yield* play.expect(Locator.text('Range: 2026-12-7 to 2026-12-10')).toExist();
      yield* play.fire(labelled('Last 7 days'), 'press');
      yield* play.expect(Locator.text('Range: 2026-12-9 to 2026-12-15')).toExist();
      expect(texts(play, 'Range: 2026-12-9 to 2026-12-15')).toHaveLength(1);
    }).pipe(Effect.scoped, provide),
  );
});

test('native time picker toggles the period and clamps typed hours and minutes', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(root('time-picker'), {});
      yield* TestHost.settle;
      yield* play.fire(nth('PM', 0), 'press');
      yield* play.expect(Locator.text('Last: 00:00')).toExist();
      yield* play.fire(nth('Hours', 0), 'input', { value: '7' });
      yield* play.expect(Locator.text('Last: 07:00')).toExist();
      yield* play.fire(nth('Minutes', 0), 'input', { value: '45' });
      yield* play.expect(Locator.text('Last: 07:45')).toExist();
      yield* play.fire(nth('Hours', 0), 'input', { value: '99' });
      expect(texts(play, 'Last: 00:45')).toEqual(['Last: 00:45']);
    }).pipe(Effect.scoped, provide),
  );
});
