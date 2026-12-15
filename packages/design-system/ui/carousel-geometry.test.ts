import { describe, expect, test } from 'bun:test';

import * as CarouselGeometry from '@repo/design-system/ui/carousel-geometry';
import * as CarouselState from '@repo/design-system/ui/carousel-state';

describe('carousel snaps', () => {
  test('a slide is a snap until the sizes are measured', () => {
    expect(CarouselGeometry.carouselSnaps(3, 0, 0)).toEqual([0, 0, 0]);
    expect(CarouselGeometry.carouselSnaps(0, 336, 336)).toEqual([]);
  });

  test('full-width slides snap one slide apart, as embla does for the basic demo', () => {
    expect(CarouselGeometry.carouselSnaps(5, 336, 336)).toEqual([0, 336, 672, 1008, 1344]);
  });

  test('the end stops where the content ends and drops the snaps it repeats', () => {
    // Three half-height slides in a 200 point container: the last view shows slides 2 and 3.
    expect(CarouselGeometry.carouselSnaps(3, 200, 100)).toEqual([0, 100]);
    expect(CarouselGeometry.carouselSnaps(4, 200, 100)).toEqual([0, 100, 200]);
  });

  test('content that fits the view has one snap', () => {
    expect(CarouselGeometry.carouselSnaps(2, 200, 100)).toEqual([0]);
  });
});

const release = (delta: number, velocity: number) =>
  CarouselGeometry.carouselRelease({ delta, velocity, slide: 336, index: 1, last: 4, loop: false });

describe('carousel motion', () => {
  const snaps = CarouselGeometry.carouselSnaps(5, 336, 336);

  test('the offset sits at the snap and follows a drag', () => {
    expect(CarouselGeometry.carouselOffset(snaps, 2, 0)).toBe(-672);
    expect(CarouselGeometry.carouselOffset(snaps, 2, -40)).toBe(-712);
  });

  test('a drag past either end resists', () => {
    expect(CarouselGeometry.carouselOffset(snaps, 0, 100)).toBeCloseTo(30);
    expect(CarouselGeometry.carouselOffset(snaps, 4, -100)).toBeCloseTo(-1374);
  });

  test('a step stops at the ends and wraps in a loop', () => {
    expect(CarouselGeometry.carouselStep(0, -1, 4, false)).toBe(0);
    expect(CarouselGeometry.carouselStep(4, 1, 4, false)).toBe(4);
    expect(CarouselGeometry.carouselStep(0, -1, 4, true)).toBe(4);
    expect(CarouselGeometry.carouselStep(4, 1, 4, true)).toBe(0);
    expect(CarouselGeometry.carouselStep(1, 1, 4, false)).toBe(2);
  });

  test('a drag settles one slide on after half a slide or a quick flick', () => {
    expect(release(-200, 0.1)).toBe(2);
    expect(release(200, 0.1)).toBe(0);
    expect(release(-100, 0.1)).toBe(1);
    expect(release(-40, 0.9)).toBe(2);
    expect(release(-3, 0.9)).toBe(1);
  });

  test('a drag settles nowhere before the slide is measured', () => {
    expect(
      CarouselGeometry.carouselRelease({
        delta: -300,
        velocity: 1,
        slide: 0,
        index: 0,
        last: 2,
        loop: false,
      }),
    ).toBe(0);
  });
});

describe('carousel presentation', () => {
  const props = {
    count: 3,
    orientation: 'horizontal',
    loop: false,
    draggable: true,
    defaultIndex: 0,
  } as const;
  const model = { index: 0, view: 0, slide: 0, drag: null };

  test('the buttons follow the slides before they are measured', () => {
    expect(CarouselState.carouselPresentation(props, model)).toMatchObject({
      count: 3,
      canPrevious: false,
      canNext: true,
      offset: 0,
    });
  });

  test('the last snap disables next, and a loop never disables a button', () => {
    const measured = { ...model, view: 200, slide: 100 };
    expect(
      CarouselState.carouselPresentation(
        { ...props, orientation: 'vertical' },
        { ...measured, index: 1 },
      ),
    ).toMatchObject({ count: 2, canPrevious: true, canNext: false, offset: -100, vertical: true });
    expect(
      CarouselState.carouselPresentation({ ...props, loop: true }, { ...model, index: 2 }),
    ).toMatchObject({
      canPrevious: true,
      canNext: true,
    });
  });

  test('a controlled index wins over the model and stays inside the snaps', () => {
    expect(CarouselState.carouselPresentation({ ...props, index: 9 }, model).index).toBe(2);
    expect(CarouselState.carouselPresentation({ ...props, index: 1 }, model).index).toBe(1);
  });

  test('a drag shows as dragging', () => {
    expect(CarouselState.carouselPresentation(props, { ...model, drag: -12 }).dragging).toBe(true);
  });
});
