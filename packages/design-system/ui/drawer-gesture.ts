/** Pure geometry and release decisions shared by the web and native drawer hosts. */

export type DrawerDirection = 'top' | 'bottom' | 'left' | 'right';
export type DrawerSnapPoint = number | string;
export type DrawerSnapGeometry = {
  readonly offsets: ReadonlyArray<number>;
  readonly dimension: number;
};

const vertical = (direction: DrawerDirection) => direction === 'top' || direction === 'bottom';
const opensTowardPositive = (direction: DrawerDirection) =>
  direction === 'bottom' || direction === 'right';

/** Resolve fractional (viewport-relative) and pixel-string snap points into host-axis offsets. */
export function drawerSnapGeometry(
  direction: DrawerDirection,
  viewport: { readonly width: number; readonly height: number },
  points: ReadonlyArray<DrawerSnapPoint>,
): DrawerSnapGeometry {
  const dimension = vertical(direction) ? viewport.height : viewport.width;
  return {
    dimension,
    offsets: points.map((point) => {
      const extent =
        typeof point === 'string' ? Number(point.replace(/px$/u, '')) : point * dimension;
      return opensTowardPositive(direction) ? dimension - extent : -dimension + extent;
    }),
  };
}

/** Convert pointer displacement to vaul's signed drag distance (positive moves toward open). */
export function drawerDraggedDistance(direction: DrawerDirection, pointerDelta: number): number {
  return pointerDelta * (opensTowardPositive(direction) ? -1 : 1);
}

/** Clamp a dragged snap offset at the most-open point; it cannot cross the last snap point. */
export function clampDrawerSnapOffset(
  direction: DrawerDirection,
  proposedOffset: number,
  offsets: ReadonlyArray<number>,
): number {
  const mostOpen = offsets.at(-1);
  if (mostOpen === undefined) {
    return proposedOffset;
  }
  return opensTowardPositive(direction)
    ? Math.max(proposedOffset, mostOpen)
    : Math.min(proposedOffset, mostOpen);
}

export type DrawerRelease =
  | { readonly kind: 'snap'; readonly index: number; readonly offset: number }
  | { readonly kind: 'close' }
  | { readonly kind: 'stay' };

/** Decide the snap or close target using vaul's nearest, sequential and velocity rules. */
export function releaseDrawerSnap(options: {
  readonly direction: DrawerDirection;
  readonly offsets: ReadonlyArray<number>;
  readonly activeIndex: number;
  /** Signed distance; positive is toward open. */
  readonly draggedDistance: number;
  readonly velocity: number;
  readonly dimension: number;
  readonly sequential?: boolean;
  readonly dismissible?: boolean;
}): DrawerRelease {
  const { direction, offsets, activeIndex, draggedDistance, velocity } = options;
  const first = offsets[0];
  const last = offsets.at(-1);
  if (first === undefined || last === undefined) {
    return { kind: 'stay' };
  }
  const activeOffset = offsets[activeIndex] ?? 0;
  const current = opensTowardPositive(direction)
    ? activeOffset - draggedDistance
    : activeOffset + draggedDistance;
  const towardOpen = draggedDistance > 0;
  if (options.sequential !== true && velocity > 2) {
    if (!towardOpen) {
      return options.dismissible === false
        ? { kind: 'snap', index: 0, offset: first }
        : { kind: 'close' };
    }
    return { kind: 'snap', index: offsets.length - 1, offset: last };
  }
  if (velocity > 0.4 && Math.abs(draggedDistance) < options.dimension * 0.4) {
    const step = towardOpen ? 1 : -1;
    if (towardOpen && activeIndex === offsets.length - 1) {
      return { kind: 'snap', index: activeIndex, offset: activeOffset };
    }
    if (!towardOpen && activeIndex === 0 && options.dismissible !== false) {
      return { kind: 'close' };
    }
    const index = activeIndex + step;
    const offset = offsets[index];
    if (offset !== undefined) {
      return { kind: 'snap', index, offset };
    }
  }
  let nearest = { kind: 'snap' as const, index: 0, offset: first };
  for (const [index, offset] of offsets.entries()) {
    if (Math.abs(offset - current) < Math.abs(nearest.offset - current)) {
      nearest = { kind: 'snap', index, offset };
    }
  }
  return nearest;
}

/** Release without snap points: close after the distance threshold or a fast swipe. */
export function releaseDrawerWithoutSnaps(options: {
  readonly swipeOffset: number;
  readonly draggedDistance: number;
  readonly velocity: number;
  readonly dimension: number;
  readonly closeThreshold?: number;
  readonly dismissible?: boolean;
}): DrawerRelease {
  if (options.dismissible === false || options.draggedDistance > 0) {
    return { kind: 'stay' };
  }
  if (
    options.velocity > 0.4 ||
    Math.abs(options.swipeOffset) >= options.dimension * (options.closeThreshold ?? 0.25)
  ) {
    return { kind: 'close' };
  }
  return { kind: 'stay' };
}

/** Return the next handle tap target, or close when cycling past the last point is allowed. */
export function nextDrawerHandleSnap(
  activeIndex: number,
  pointCount: number,
  dismissible = true,
):
  | { readonly kind: 'snap'; readonly index: number }
  | { readonly kind: 'close' }
  | { readonly kind: 'stay' } {
  if (pointCount <= 0) {
    return dismissible ? { kind: 'stay' } : { kind: 'close' };
  }
  if (activeIndex < 0 || activeIndex >= pointCount) {
    return { kind: 'stay' };
  }
  if (activeIndex === pointCount - 1) {
    return dismissible ? { kind: 'close' } : { kind: 'snap', index: activeIndex };
  }
  return { kind: 'snap', index: activeIndex + 1 };
}
