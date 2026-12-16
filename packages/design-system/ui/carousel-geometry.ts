/**
 * The scroll geometry of a carousel, shared by the web and native hosts. It follows
 * embla-carousel's defaults (`align: 'start'`, `containScroll: 'trimSnaps'`): a slide
 * snaps to the start of the view, the last snap stops where the content ends, and
 * snaps that the end would repeat are dropped.
 */

const tolerance = 1;
/** How much of a drag past the first or last snap the content follows. */
const resistance = 0.3;
/** A swipe faster than this, in points per millisecond, moves one slide however short. */
const flickVelocity = 0.4;
const flickDistance = 10;

/**
 * The scroll position of each snap, in points from the start. `view` is the size of the
 * scrolled content along the axis (embla's container) and `slide` the size of one slide,
 * both zero until measured. Until then each slide is one snap at position zero, so the
 * count and the buttons already agree with the slides.
 */
export function carouselSnaps(count: number, view: number, slide: number): ReadonlyArray<number> {
  if (count <= 0) {
    return [];
  }
  if (view <= 0 || slide <= 0) {
    return globalThis.Array.from({ length: count }, () => 0);
  }
  const max = Math.max(0, count * slide - view);
  if (max <= tolerance) {
    return [0];
  }
  const bounded = globalThis.Array.from({ length: count }, (_, index) => {
    const snap = Math.min(max, index * slide);
    if (index === 0) {
      return 0;
    }
    if (index === count - 1 || max - snap <= tolerance) {
      return max;
    }
    return snap;
  });
  const start = bounded.lastIndexOf(0);
  const end = bounded.indexOf(max) + 1;
  return bounded.slice(start, end);
}

/** The content offset for a snap, moved by `drag` points. Past either end the content resists. */
export function carouselOffset(snaps: ReadonlyArray<number>, index: number, drag: number): number {
  const max = snaps.at(-1) ?? 0;
  const offset = -(snaps[index] ?? 0) + drag;
  if (offset > 0) {
    return offset * resistance;
  }
  if (offset < -max) {
    return -max + (offset + max) * resistance;
  }
  return offset;
}

/** The snap one step from `index`: it stops at the ends, or wraps when `loop` is set. */
export function carouselStep(index: number, step: 1 | -1, last: number, loop: boolean): number {
  const next = index + step;
  if (next < 0) {
    return loop ? last : 0;
  }
  if (next > last) {
    return loop ? 0 : last;
  }
  return next;
}

/** The snap a released drag settles on: one slide on, after half a slide or a quick flick. */
export function carouselRelease(options: {
  readonly delta: number;
  readonly velocity: number;
  readonly slide: number;
  readonly index: number;
  readonly last: number;
  readonly loop: boolean;
}): number {
  const distance = Math.abs(options.delta);
  const flicked = options.velocity > flickVelocity && distance > flickDistance;
  if (options.slide <= 0 || (distance < options.slide / 2 && !flicked)) {
    return options.index;
  }
  return carouselStep(options.index, options.delta < 0 ? 1 : -1, options.last, options.loop);
}
