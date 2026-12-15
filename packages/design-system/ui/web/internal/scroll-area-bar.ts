import * as ScrollAreaGeometry from '@repo/design-system/ui/scroll-area-geometry';
import type { ScrollSizes } from '@repo/design-system/ui/scroll-area-geometry';

export type Axis = 'x' | 'y';

/** What a scrollbar needs of its scroll area. */
export type BarContext = {
  readonly root: HTMLElement;
  readonly viewport: HTMLElement;
  readonly content: HTMLElement | null;
  /** Ends every listener and observer of the scroll area. */
  readonly signal: AbortSignal;
  readonly reversed: () => boolean;
  /** Runs `measure` after the next frame of a resize of the element. */
  readonly observe: (element: Element, measure: () => void) => void;
  /** The bar's overflow changed, so its presence may too. */
  readonly changed: () => void;
};

export type Bar = {
  readonly axis: Axis;
  readonly element: HTMLElement;
  readonly overflow: () => boolean;
  /** Moves the thumb to the viewport's scroll position. */
  readonly place: () => void;
};

/** A computed length is always in pixels. */
const pixels = (value: string) => Math.trunc(Number(value.replace('px', '')));

/**
 * One scrollbar, as Radix's `ScrollAreaScrollbar` and `ScrollAreaThumb`: it
 * measures the content for the thumb's size, drags the thumb, scrolls to a
 * press on the track and takes the wheel over it.
 */
export function makeBar(ctx: BarContext, axis: Axis): Bar | null {
  const { root, viewport, content, signal } = ctx;
  const horizontal = axis === 'x';
  const element = root.querySelector<HTMLElement>(
    `:scope > [data-orientation=${horizontal ? 'horizontal' : 'vertical'}]`,
  );
  if (element === null) {
    return null;
  }
  const thumb = element.firstElementChild instanceof HTMLElement ? element.firstElementChild : null;
  const doc = root.ownerDocument;
  const listen = { signal };
  let sizes: ScrollSizes = { content: 0, viewport: 0, size: 0, padStart: 0, padEnd: 0 };
  let overflow = false;
  let grab = 0;
  let box: DOMRect | null = null;
  let userSelect = '';

  const reversed = () => horizontal && ctx.reversed();
  const position = () => (horizontal ? viewport.scrollLeft : viewport.scrollTop);
  const scrollTo = (value: number) => {
    if (horizontal) {
      viewport.scrollLeft = value;
    } else {
      viewport.scrollTop = value;
    }
  };
  const place = () => {
    if (thumb === null) {
      return;
    }
    const offset = ScrollAreaGeometry.thumbOffset(sizes, position(), reversed());
    thumb.style.transform = horizontal
      ? `translate3d(${offset}px, 0, 0)`
      : `translate3d(0, ${offset}px, 0)`;
  };
  const measure = () => {
    const style = getComputedStyle(element);
    sizes = {
      content: horizontal ? viewport.scrollWidth : viewport.scrollHeight,
      viewport: horizontal ? viewport.offsetWidth : viewport.offsetHeight,
      size: horizontal ? element.clientWidth : element.clientHeight,
      padStart: pixels(horizontal ? style.paddingLeft : style.paddingTop),
      padEnd: pixels(horizontal ? style.paddingRight : style.paddingBottom),
    };
    if (thumb !== null) {
      thumb.style[horizontal ? 'width' : 'height'] = `${ScrollAreaGeometry.thumbSize(sizes)}px`;
      thumb.style.display = ScrollAreaGeometry.hasThumb(sizes) ? '' : 'none';
      thumb.dataset['state'] = ScrollAreaGeometry.hasThumb(sizes) ? 'visible' : 'hidden';
    }
    place();
  };
  const measureOverflow = () => {
    overflow = horizontal
      ? viewport.offsetWidth < viewport.scrollWidth
      : viewport.offsetHeight < viewport.scrollHeight;
    ctx.changed();
  };
  const drag = (event: PointerEvent) => {
    if (box !== null) {
      const pointer = horizontal ? event.clientX - box.left : event.clientY - box.top;
      scrollTo(ScrollAreaGeometry.scrollFromPointer(sizes, pointer, grab, reversed()));
    }
  };

  element.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button !== 0 || !(event.target instanceof Element)) {
        return;
      }
      event.target.setPointerCapture(event.pointerId);
      box = element.getBoundingClientRect();
      userSelect = doc.body.style.webkitUserSelect;
      doc.body.style.webkitUserSelect = 'none';
      viewport.style.scrollBehavior = 'auto';
      drag(event);
    },
    listen,
  );
  element.addEventListener('pointermove', drag, listen);
  element.addEventListener(
    'pointerup',
    (event) => {
      if (event.target instanceof Element && event.target.hasPointerCapture(event.pointerId)) {
        event.target.releasePointerCapture(event.pointerId);
      }
      doc.body.style.webkitUserSelect = userSelect;
      viewport.style.scrollBehavior = '';
      box = null;
    },
    listen,
  );
  thumb?.addEventListener(
    'pointerdown',
    (event) => {
      const rect = thumb.getBoundingClientRect();
      grab = horizontal ? event.clientX - rect.left : event.clientY - rect.top;
    },
    { signal, capture: true },
  );
  thumb?.addEventListener('pointerup', () => (grab = 0), listen);
  // The wheel over the bar scrolls the viewport, and keeps the page still while it can.
  doc.addEventListener(
    'wheel',
    (event) => {
      if (!(event.target instanceof Node) || !element.contains(event.target)) {
        return;
      }
      const next = horizontal
        ? viewport.scrollLeft + event.deltaX
        : viewport.scrollTop + event.deltaY;
      scrollTo(next);
      if (next > 0 && next < sizes.content - sizes.viewport) {
        event.preventDefault();
      }
    },
    { signal, passive: false },
  );
  ctx.observe(element, measure);
  ctx.observe(content ?? viewport, measure);
  ctx.observe(viewport, measureOverflow);
  if (content !== null) {
    ctx.observe(content, measureOverflow);
  }
  // Radix measures in layout effects, and lets the first resize settle: measure now too.
  measure();
  measureOverflow();
  return { axis, element, overflow: () => overflow, place };
}
