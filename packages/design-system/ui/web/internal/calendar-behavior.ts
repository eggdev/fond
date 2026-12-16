import * as CalendarState from '@repo/design-system/ui/calendar-state';
import { calendarMotion } from '@repo/design-system/ui/web/internal/calendar-motion.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

// The calendar's DOM work: the focused day takes the focus, the day buttons
// keep the arrow, Page and Home/End keys from scrolling, and `animate` slides
// the weeks and fades the caption as react-day-picker's `useAnimation` does.

/** react-day-picker's `DayButton` effect: focus the button while its day is focused. */
export const focusDayButton = Mount.make(
  'DesignSystemCalendarDayFocus',
  { args: { focused: Schema.Boolean } },
  (node: HTMLElement, args, changes) =>
    Effect.gen(function* () {
      // A freshly drawn month mounts its buttons before they are attached.
      for (let i = 0; i < 20 && !node.isConnected; i++) {
        yield* Effect.yieldNow;
      }
      if (args.focused) {
        node.focus();
      }
      let last = args.focused;
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (next.focused && !last) {
            node.focus();
          }
          last = next.focused;
        }),
      );
      return Component.noop;
    }),
);

const classesOf = (style: (typeof calendarMotion)[keyof typeof calendarMotion]) =>
  (stylex.props(style).className ?? '').split(' ').filter(Boolean);
const motion = {
  captionAfterEnter: classesOf(calendarMotion.fadeIn),
  captionBeforeEnter: classesOf(calendarMotion.fadeIn),
  captionAfterExit: classesOf(calendarMotion.fadeOut),
  captionBeforeExit: classesOf(calendarMotion.fadeOut),
};
const weeksClasses = (rtl: boolean) => ({
  afterEnter: classesOf(rtl ? calendarMotion.slideInLeft : calendarMotion.slideInRight),
  beforeEnter: classesOf(rtl ? calendarMotion.slideInRight : calendarMotion.slideInLeft),
  afterExit: classesOf(rtl ? calendarMotion.slideOutLeft : calendarMotion.slideOutRight),
  beforeExit: classesOf(rtl ? calendarMotion.slideOutRight : calendarMotion.slideOutLeft),
});

const query = (el: Element, name: string) => {
  const found = el.querySelector(`[data-animated-${name}]`);
  return found instanceof HTMLElement ? found : null;
};
const queryMonths = (el: Element) =>
  [...el.querySelectorAll('[data-animated-month]')].filter((m) => m instanceof HTMLElement);

/** One month change: the old month's snapshot slides out over the new one, which slides in. */
function animateMonths(root: HTMLElement, snapshot: HTMLElement, after: boolean, rtl: boolean) {
  const weeks = weeksClasses(rtl);
  const captionEnter = after ? motion.captionAfterEnter : motion.captionBeforeEnter;
  const weeksEnter = after ? weeks.afterEnter : weeks.beforeEnter;
  const previous = queryMonths(snapshot);
  const navEl = query(root, 'nav');
  root.style.isolation = 'isolate';
  if (navEl) {
    navEl.style.zIndex = '1';
  }
  for (const [index, current] of queryMonths(root).entries()) {
    const old = previous[index];
    if (!old) {
      continue;
    }
    current.style.position = 'relative';
    current.style.overflow = 'hidden';
    const caption = query(current, 'caption');
    const weeksEl = query(current, 'weeks');
    caption?.classList.add(...captionEnter);
    weeksEl?.classList.add(...weeksEnter);
    const cleanUp = () => {
      root.style.isolation = '';
      if (navEl) {
        navEl.style.zIndex = '';
      }
      caption?.classList.remove(...captionEnter);
      weeksEl?.classList.remove(...weeksEnter);
      current.style.position = '';
      current.style.overflow = '';
      old.remove();
    };
    old.style.pointerEvents = 'none';
    old.style.position = 'absolute';
    old.style.overflow = 'hidden';
    old.setAttribute('aria-hidden', 'true');
    const oldWeekdays = query(old, 'weekdays');
    if (oldWeekdays) {
      oldWeekdays.style.opacity = '0';
    }
    const oldCaption = query(old, 'caption');
    if (oldCaption) {
      oldCaption.classList.add(...(after ? motion.captionBeforeExit : motion.captionAfterExit));
      oldCaption.addEventListener('animationend', cleanUp, { once: true });
    } else {
      cleanUp();
    }
    query(old, 'weeks')?.classList.add(...(after ? weeks.beforeExit : weeks.afterExit));
    current.prepend(old);
  }
}

/** Cancels a key that moves the focused day, so the page does not scroll. */
function onKeyDown(event: KeyboardEvent) {
  if (
    CalendarState.isNavKey(event.key) &&
    event.target instanceof Element &&
    event.target.closest('[data-day]') !== null
  ) {
    event.preventDefault();
    event.stopPropagation();
  }
}

/**
 * The calendar root: cancels the keys that move the focused day, and with
 * `enabled` animates a change of the first month shown. `signature` changes
 * with the weeks, so the snapshot a change animates away from stays fresh.
 */
export const calendarRoot = Mount.make(
  'DesignSystemCalendarRoot',
  {
    args: {
      enabled: Schema.Boolean,
      rtl: Schema.Boolean,
      firstMonth: Schema.Number,
      focused: Schema.Boolean,
      signature: Schema.String,
    },
    beforeCommit: true,
  },
  (root: HTMLElement, args, changes) =>
    Effect.gen(function* () {
      yield* Effect.acquireRelease(
        Effect.sync(() => root.addEventListener('keydown', onKeyDown)),
        () => Effect.sync(() => root.removeEventListener('keydown', onKeyDown)),
      );
      let snapshot: HTMLElement | null = null;
      let shown = args.firstMonth;
      const run = (next: typeof args) => {
        const before = shown;
        shown = next.firstMonth;
        if (!next.enabled) {
          return;
        }
        const previous = snapshot;
        const animating =
          root.querySelector('[data-animated-month] [data-animated-month]') !== null;
        const clone = root.cloneNode(true);
        snapshot = clone instanceof HTMLElement ? clone : null;
        for (const nested of snapshot?.querySelectorAll(
          '[data-animated-month] [data-animated-month]',
        ) ?? []) {
          nested.remove();
        }
        if (animating || before === next.firstMonth || next.focused || previous === null) {
          return;
        }
        animateMonths(root, previous, next.firstMonth > before, next.rtl);
      };
      run(args);
      yield* Stream.runForEach(changes, (next) => Effect.sync(() => run(next)));
      return Component.noop;
    }).pipe(Effect.scoped),
);
