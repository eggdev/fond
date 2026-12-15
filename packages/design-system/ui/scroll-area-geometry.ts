import type { ScrollAreaType } from '@repo/design-system/ui/scroll-area-options';
import { Match } from 'effect';

/** The smallest a thumb gets, as in Radix. */
export const minThumb = 18;

/** One axis of a scroll area, in pixels. `size` is the track, `padStart` and `padEnd` what its padding takes. */
export type ScrollSizes = {
  readonly content: number;
  readonly viewport: number;
  readonly size: number;
  readonly padStart: number;
  readonly padEnd: number;
};
type Range = readonly [number, number];

const clamp = (value: number, [min, max]: Range) => Math.min(max, Math.max(min, value));

/** Maps `input` onto `output` linearly. A flat input or output gives the output's start. */
const linearScale = (input: Range, output: Range) => (value: number) => {
  if (input[0] === input[1] || output[0] === output[1]) {
    return output[0];
  }
  const ratio = (output[1] - output[0]) / (input[1] - input[0]);
  return output[0] + ratio * (value - input[0]);
};

const track = (sizes: ScrollSizes) => sizes.size - sizes.padStart - sizes.padEnd;
const maxScroll = (sizes: ScrollSizes) => sizes.content - sizes.viewport;
/** The scroll positions of an axis: right-to-left horizontal scrolling runs below zero. */
const scrollRange = (sizes: ScrollSizes, reversed: boolean): Range =>
  reversed ? [maxScroll(sizes) * -1, 0] : [0, maxScroll(sizes)];

/** The share of the content that the viewport shows. */
function thumbRatio(sizes: ScrollSizes) {
  const ratio = sizes.viewport / sizes.content;
  return Number.isNaN(ratio) ? 0 : ratio;
}
export const thumbSize = (sizes: ScrollSizes) =>
  Math.max(track(sizes) * thumbRatio(sizes), minThumb);
/** A thumb shows only while the content is larger than the viewport. */
export const hasThumb = (sizes: ScrollSizes) => thumbRatio(sizes) > 0 && thumbRatio(sizes) < 1;

/** Where the thumb sits along the track for a scroll position. */
export function thumbOffset(sizes: ScrollSizes, scroll: number, reversed: boolean) {
  return linearScale(
    [0, maxScroll(sizes)],
    [0, track(sizes) - thumbSize(sizes)],
  )(clamp(scroll, scrollRange(sizes, reversed)));
}

/**
 * The scroll position for a pointer along the track. `grab` is where the
 * pointer holds the thumb, or 0 for a press on the track, which centers it.
 */
export function scrollFromPointer(
  sizes: ScrollSizes,
  pointer: number,
  grab: number,
  reversed: boolean,
) {
  const thumb = thumbSize(sizes);
  const offset = grab || thumb / 2;
  const min = sizes.padStart + offset;
  const max = sizes.size - sizes.padEnd - (thumb - offset);
  return linearScale([min, max], scrollRange(sizes, reversed))(pointer);
}

/** Radix's scroll state: hidden, scrolling, idle after scrolling, and interacting with the bar. */
export type ScrollVisibility = 'hidden' | 'scrolling' | 'interacting' | 'idle';
export type ScrollSignal = 'SCROLL' | 'SCROLL_END' | 'POINTER_ENTER' | 'POINTER_LEAVE' | 'HIDE';

const scrollTable: globalThis.Record<
  ScrollVisibility,
  Partial<globalThis.Record<ScrollSignal, ScrollVisibility>>
> = {
  hidden: { SCROLL: 'scrolling' },
  scrolling: { SCROLL_END: 'idle', POINTER_ENTER: 'interacting' },
  interacting: { SCROLL: 'interacting', POINTER_LEAVE: 'idle' },
  idle: { HIDE: 'hidden', SCROLL: 'scrolling', POINTER_ENTER: 'interacting' },
};
/** The state a signal leads to, or `undefined` when the signal changes nothing. */
export function nextScrollVisibility(state: ScrollVisibility, signal: ScrollSignal) {
  const next = scrollTable[state][signal];
  return next === state ? undefined : next;
}

export type BarPresence = {
  readonly type: ScrollAreaType;
  readonly forceMount: boolean;
  readonly hover: boolean;
  readonly scroll: ScrollVisibility;
  readonly overflow: boolean;
};
type BarPresenceResult = {
  readonly present: boolean;
  readonly state: 'visible' | 'hidden' | undefined;
};

const barPresenceResult = (present: boolean, state?: 'visible' | 'hidden'): BarPresenceResult => ({
  present,
  state,
});

/** Whether a scrollbar is drawn and its `data-state`, as Radix's presence for each `type`. */
export function barPresence({
  type,
  forceMount,
  hover,
  scroll,
  overflow,
}: BarPresence): BarPresenceResult {
  return Match.value(type).pipe(
    Match.when('hover', () =>
      barPresenceResult(
        (forceMount || hover) && (forceMount || overflow),
        hover ? 'visible' : 'hidden',
      ),
    ),
    Match.when('scroll', () =>
      barPresenceResult(
        forceMount || scroll !== 'hidden',
        scroll === 'hidden' ? 'hidden' : 'visible',
      ),
    ),
    Match.when('auto', () =>
      barPresenceResult(forceMount || overflow, overflow ? 'visible' : 'hidden'),
    ),
    Match.when('always', () => barPresenceResult(true)),
    Match.exhaustive,
  );
}
