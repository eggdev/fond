import { describe, expect, test } from 'bun:test';

import * as ScrollAreaGeometry from '@repo/design-system/ui/scroll-area-geometry';
import type { ScrollSizes } from '@repo/design-system/ui/scroll-area-geometry';

/** The tall list of the gallery: 1912px of content in 286px, on a 286px track with a 1px padding. */
const tall: ScrollSizes = { content: 1912, viewport: 286, size: 286, padStart: 1, padEnd: 1 };

describe('scroll area thumb', () => {
  test('sizes by the share of content in view and never below the minimum', () => {
    expect(ScrollAreaGeometry.thumbSize(tall)).toBeCloseTo(42.47, 1);
    expect(ScrollAreaGeometry.thumbSize({ ...tall, content: 100_000 })).toBe(
      ScrollAreaGeometry.minThumb,
    );
  });

  test('shows only while the content is larger than the viewport', () => {
    expect(ScrollAreaGeometry.hasThumb(tall)).toBe(true);
    expect(ScrollAreaGeometry.hasThumb({ ...tall, content: 286 })).toBe(false);
    expect(ScrollAreaGeometry.hasThumb({ ...tall, content: 0, viewport: 0 })).toBe(false);
  });

  test('moves along the track from the start to the end of the scroll', () => {
    const end = tall.content - tall.viewport;
    expect(ScrollAreaGeometry.thumbOffset(tall, 0, false)).toBe(0);
    expect(ScrollAreaGeometry.thumbOffset(tall, end, false)).toBeCloseTo(
      284 - ScrollAreaGeometry.thumbSize(tall),
      5,
    );
    expect(ScrollAreaGeometry.thumbOffset(tall, end * 2, false)).toBeCloseTo(
      284 - ScrollAreaGeometry.thumbSize(tall),
      5,
    );
    expect(ScrollAreaGeometry.thumbOffset(tall, -50, false)).toBe(0);
  });

  test('runs below zero for right-to-left horizontal scrolling', () => {
    const end = tall.content - tall.viewport;
    expect(ScrollAreaGeometry.thumbOffset(tall, 0, true)).toBe(0);
    expect(ScrollAreaGeometry.thumbOffset(tall, -end, true)).toBeCloseTo(
      ScrollAreaGeometry.thumbSize(tall) - 284,
      5,
    );
    expect(ScrollAreaGeometry.thumbOffset(tall, end, true)).toBe(0);
  });
});

describe('scroll area pointer', () => {
  const end = tall.content - tall.viewport;

  test('a press on the track centers the thumb on the pointer', () => {
    expect(
      ScrollAreaGeometry.scrollFromPointer(
        tall,
        1 + ScrollAreaGeometry.thumbSize(tall) / 2,
        0,
        false,
      ),
    ).toBeCloseTo(0, 5);
    const last = 285 - ScrollAreaGeometry.thumbSize(tall) / 2;
    expect(ScrollAreaGeometry.scrollFromPointer(tall, last, 0, false)).toBeCloseTo(end, 5);
  });

  test('a drag keeps the thumb where the pointer grabbed it', () => {
    expect(ScrollAreaGeometry.scrollFromPointer(tall, 1 + 10, 10, false)).toBeCloseTo(0, 5);
    expect(
      ScrollAreaGeometry.scrollFromPointer(
        tall,
        285 - (ScrollAreaGeometry.thumbSize(tall) - 10),
        10,
        false,
      ),
    ).toBeCloseTo(end, 5);
  });
});

describe('scroll area presence', () => {
  const idle = { forceMount: false, hover: false, scroll: 'hidden', overflow: false } as const;

  test('hover shows a bar with overflow while the pointer is in', () => {
    expect(ScrollAreaGeometry.barPresence({ ...idle, type: 'hover', overflow: true })).toEqual({
      present: false,
      state: 'hidden',
    });
    expect(
      ScrollAreaGeometry.barPresence({ ...idle, type: 'hover', overflow: true, hover: true }),
    ).toEqual({
      present: true,
      state: 'visible',
    });
    expect(ScrollAreaGeometry.barPresence({ ...idle, type: 'hover', hover: true })).toEqual({
      present: false,
      state: 'visible',
    });
  });

  test('forceMount keeps the bar mounted for every type', () => {
    for (const type of ['hover', 'scroll', 'auto'] as const) {
      expect(ScrollAreaGeometry.barPresence({ ...idle, type, forceMount: true }).present).toBe(
        true,
      );
    }
  });

  test('scroll follows the scroll state and auto follows overflow', () => {
    expect(ScrollAreaGeometry.barPresence({ ...idle, type: 'scroll', scroll: 'idle' })).toEqual({
      present: true,
      state: 'visible',
    });
    expect(ScrollAreaGeometry.barPresence({ ...idle, type: 'auto', overflow: true })).toEqual({
      present: true,
      state: 'visible',
    });
    expect(ScrollAreaGeometry.barPresence({ ...idle, type: 'auto' }).present).toBe(false);
  });

  test('always draws the bar with no state', () => {
    expect(ScrollAreaGeometry.barPresence({ ...idle, type: 'always' })).toEqual({
      present: true,
      state: undefined,
    });
  });
});

describe('scroll area visibility', () => {
  test('hides, shows while scrolling, rests, then hides again', () => {
    expect(ScrollAreaGeometry.nextScrollVisibility('hidden', 'SCROLL')).toBe('scrolling');
    expect(ScrollAreaGeometry.nextScrollVisibility('scrolling', 'SCROLL_END')).toBe('idle');
    expect(ScrollAreaGeometry.nextScrollVisibility('idle', 'HIDE')).toBe('hidden');
  });

  test('the pointer on the bar holds it until the pointer leaves', () => {
    expect(ScrollAreaGeometry.nextScrollVisibility('idle', 'POINTER_ENTER')).toBe('interacting');
    expect(ScrollAreaGeometry.nextScrollVisibility('interacting', 'SCROLL')).toBeUndefined();
    expect(ScrollAreaGeometry.nextScrollVisibility('interacting', 'HIDE')).toBeUndefined();
    expect(ScrollAreaGeometry.nextScrollVisibility('interacting', 'POINTER_LEAVE')).toBe('idle');
  });

  test('a signal that changes nothing returns undefined', () => {
    expect(ScrollAreaGeometry.nextScrollVisibility('hidden', 'HIDE')).toBeUndefined();
    expect(ScrollAreaGeometry.nextScrollVisibility('scrolling', 'SCROLL')).toBeUndefined();
  });
});
