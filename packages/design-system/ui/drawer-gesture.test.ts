import { describe, expect, test } from 'bun:test';

import * as DrawerGesture from '@repo/design-system/ui/drawer-gesture';

describe('drawer gesture geometry', () => {
  test.each([
    ['bottom', [700, 400, 700]],
    ['top', [-700, -400, -700]],
    ['right', [875, 500, 900]],
    ['left', [-875, -500, -900]],
  ] as const)(
    'resolves %s points from viewport fractions and px strings',
    (direction, expected) => {
      const geometry = DrawerGesture.drawerSnapGeometry(direction, { width: 1000, height: 800 }, [
        0.125,
        0.5,
        '100px',
      ]);
      expect(geometry.offsets).toEqual(expected);
      expect(geometry.dimension).toBe(direction === 'bottom' || direction === 'top' ? 800 : 1000);
    },
  );

  test('uses signed axis distance and clamps backwards at the most open point', () => {
    expect(DrawerGesture.drawerDraggedDistance('bottom', -30)).toBe(30);
    expect(DrawerGesture.drawerDraggedDistance('top', 30)).toBe(30);
    expect(DrawerGesture.drawerDraggedDistance('right', -30)).toBe(30);
    expect(DrawerGesture.drawerDraggedDistance('left', 30)).toBe(30);
    expect(DrawerGesture.clampDrawerSnapOffset('bottom', 10, [700, 200])).toBe(200);
    expect(DrawerGesture.clampDrawerSnapOffset('top', -10, [-700, -200])).toBe(-200);
  });

  test('chooses closest point, sequential step, and velocity fling targets', () => {
    const base = {
      direction: 'bottom' as const,
      offsets: [700, 400, 100],
      activeIndex: 1,
      dimension: 800,
    };
    expect(
      DrawerGesture.releaseDrawerSnap({ ...base, draggedDistance: 120, velocity: 0.1 }),
    ).toEqual({
      kind: 'snap',
      index: 1,
      offset: 400,
    });
    expect(
      DrawerGesture.releaseDrawerSnap({
        ...base,
        draggedDistance: 0,
        velocity: 0.5,
        sequential: true,
      }),
    ).toEqual({ kind: 'snap', index: 0, offset: 700 });
    expect(
      DrawerGesture.releaseDrawerSnap({ ...base, draggedDistance: 10, velocity: 2.1 }),
    ).toEqual({
      kind: 'snap',
      index: 2,
      offset: 100,
    });
    expect(
      DrawerGesture.releaseDrawerSnap({
        ...base,
        draggedDistance: 0,
        velocity: 2.1,
        sequential: true,
      }),
    ).toEqual({ kind: 'snap', index: 0, offset: 700 });
    expect(
      DrawerGesture.releaseDrawerSnap({
        ...base,
        activeIndex: 0,
        draggedDistance: -20,
        velocity: 0.5,
      }),
    ).toEqual({ kind: 'close' });
    expect(
      DrawerGesture.releaseDrawerSnap({
        ...base,
        activeIndex: 0,
        draggedDistance: -20,
        velocity: 0.5,
        dismissible: false,
      }),
    ).toEqual({ kind: 'snap', index: 0, offset: 700 });
    expect(
      DrawerGesture.releaseDrawerSnap({
        ...base,
        activeIndex: 2,
        draggedDistance: 20,
        velocity: 0.5,
      }),
    ).toEqual({ kind: 'snap', index: 2, offset: 100 });
  });

  test('uses distance threshold and refuses closes when not dismissible without snaps', () => {
    expect(
      DrawerGesture.releaseDrawerWithoutSnaps({
        swipeOffset: 25,
        draggedDistance: -25,
        velocity: 0,
        dimension: 100,
        closeThreshold: 0.25,
      }),
    ).toEqual({ kind: 'close' });
    expect(
      DrawerGesture.releaseDrawerWithoutSnaps({
        swipeOffset: 24,
        draggedDistance: -24,
        velocity: 0,
        dimension: 100,
      }),
    ).toEqual({ kind: 'stay' });
    expect(
      DrawerGesture.releaseDrawerWithoutSnaps({
        swipeOffset: 1,
        draggedDistance: -1,
        velocity: 0.41,
        dimension: 100,
      }),
    ).toEqual({ kind: 'close' });
    expect(
      DrawerGesture.releaseDrawerWithoutSnaps({
        swipeOffset: 90,
        draggedDistance: -90,
        velocity: 1,
        dimension: 100,
        dismissible: false,
      }),
    ).toEqual({ kind: 'stay' });
    expect(
      DrawerGesture.releaseDrawerWithoutSnaps({
        swipeOffset: 0,
        draggedDistance: 10,
        velocity: 1,
        dimension: 100,
      }),
    ).toEqual({ kind: 'stay' });
  });

  test('cycles handle points and honors dismissible', () => {
    expect(DrawerGesture.nextDrawerHandleSnap(0, 3)).toEqual({ kind: 'snap', index: 1 });
    expect(DrawerGesture.nextDrawerHandleSnap(2, 3)).toEqual({ kind: 'close' });
    expect(DrawerGesture.nextDrawerHandleSnap(2, 3, false)).toEqual({ kind: 'snap', index: 2 });
    expect(DrawerGesture.nextDrawerHandleSnap(0, 0, false)).toEqual({ kind: 'close' });
    expect(DrawerGesture.nextDrawerHandleSnap(-1, 3)).toEqual({ kind: 'stay' });
  });
});
