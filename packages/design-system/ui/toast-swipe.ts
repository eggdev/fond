import type { ToastSwipeDirection } from '@repo/design-system/ui/toast-options';

/** Radix's `isDeltaInDirection`: the move is mostly along the swipe direction, and past `threshold`. */
export function swipeInDirection(
  delta: { readonly x: number; readonly y: number },
  direction: ToastSwipeDirection,
  threshold: number,
) {
  const x = Math.abs(delta.x);
  const y = Math.abs(delta.y);
  const horizontal = x > y;
  if (direction === 'left' || direction === 'right') {
    return horizontal && x > threshold;
  }
  return !horizontal && y > threshold;
}

/** A swipe follows its direction only: it never moves back past where it started. */
export function swipeDelta(direction: ToastSwipeDirection, x: number, y: number) {
  const horizontal = direction === 'left' || direction === 'right';
  const clamp = (value: number) =>
    direction === 'left' || direction === 'up' ? Math.min(0, value) : Math.max(0, value);
  return { x: horizontal ? clamp(x) : 0, y: horizontal ? 0 : clamp(y) };
}
