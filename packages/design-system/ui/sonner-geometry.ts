import type { SonnerOffset, SonnerPosition } from '@repo/design-system/ui/sonner-options';

/** Sonner's numbers: the library's stylesheet and its `Toaster` fix each of them. */
export const sonner = {
  visibleToasts: 3,
  lifetime: 4000,
  /** Milliseconds between two ticks of the lifetime clock. */
  tick: 100,
  width: 356,
  gap: 14,
  swipeThreshold: 45,
  /** Milliseconds a removed toast stays for its exit before it leaves the list. */
  unmountDelay: 200,
  viewportOffset: 24,
  mobileOffset: 16,
} as const;

export type SonnerHeight = {
  readonly toastId: number | string;
  readonly height: number;
  readonly position: SonnerPosition | undefined;
};

/** The offset of a toast: the heights of the toasts in front of it and a gap for each. */
export function sonnerOffset(
  toastId: number | string,
  heights: ReadonlyArray<SonnerHeight>,
  gap: number,
) {
  // A toast with no measured height yet has index -1, as in the library.
  const index = heights.findIndex((entry) => entry.toastId === toastId);
  let before = 0;
  for (const [at, entry] of heights.entries()) {
    if (at < index) {
      before += entry.height;
    }
  }
  return index * gap + before;
}

export type SonnerFrameInput = {
  readonly index: number;
  readonly top: boolean;
  readonly mounted: boolean;
  readonly removed: boolean;
  readonly swiping: boolean;
  readonly swipeOut: boolean;
  readonly swipeDirection: 'left' | 'right' | 'up' | 'down' | null;
  readonly swipeX: number;
  readonly swipeY: number;
  readonly expanded: boolean;
  readonly visible: boolean;
  readonly gap: number;
  /** The offset to use now: the live one, or the one a removed toast kept. */
  readonly offset: number;
  /** Undefined lets an expanded toast be as tall as its content. */
  readonly initialHeight: number | undefined;
  readonly frontHeight: number;
};

/** A distance as pixels plus a share of the toast's own height, as CSS `translateY` takes it. */
export type SonnerShift = { readonly px: number; readonly pct: number };

export type SonnerFrame = {
  readonly y: SonnerShift;
  readonly scale: number;
  readonly opacity: number;
  /** Undefined lets the toast be as tall as its content. */
  readonly height: number | undefined;
  /** A toast behind the front one of a closed stack hides its content. */
  readonly contentHidden: boolean;
  readonly interactive: boolean;
  /** How the toast moves to its next frame. */
  readonly motion: 'stack' | 'leave' | 'drag' | 'swipe-out';
  /** The distance a swipe moved, or where a swipe out ends. */
  readonly swipe: { readonly x: number; readonly y: number };
  readonly swipeOutShift: SonnerShift | undefined;
};

const none: SonnerShift = { px: 0, pct: 0 };

/**
 * Where one toast sits. Sonner's stylesheet picks this with attribute
 * selectors, the last matching rule winning; this follows the same order.
 */
export function sonnerFrame(input: SonnerFrameInput): SonnerFrame {
  const lift = input.top ? 1 : -1;
  const front = input.index === 0;
  let y: SonnerShift = { px: 0, pct: -lift * 100 };
  let opacity = 0;
  let height: number | undefined;
  let scale = 1;
  let contentHidden = false;
  let motion: SonnerFrame['motion'] = 'stack';
  if (input.mounted) {
    y = none;
    opacity = 1;
  }
  if (!input.expanded && !front) {
    y = { px: lift * input.gap * input.index, pct: 0 };
    scale = 1 - input.index * 0.05;
    height = input.frontHeight;
    contentHidden = true;
  }
  if (!input.visible) {
    opacity = 0;
  }
  if (input.mounted && input.expanded) {
    y = { px: lift * input.offset, pct: 0 };
    height = input.initialHeight;
  }
  if (input.removed && !input.swipeOut) {
    opacity = 0;
    if (front) {
      y = { px: 0, pct: -lift * 100 };
    } else if (input.expanded) {
      y = { px: lift * input.offset, pct: -lift * 100 };
    } else {
      y = { px: 0, pct: 40 };
      scale = 1;
      motion = 'leave';
    }
  }
  let swipeOutShift: SonnerShift | undefined;
  if (input.swipeOut && input.swipeDirection !== null) {
    const sign = input.swipeDirection === 'left' || input.swipeDirection === 'up' ? -1 : 1;
    swipeOutShift = {
      px:
        input.swipeDirection === 'left' || input.swipeDirection === 'right'
          ? input.swipeX
          : input.swipeY,
      pct: sign * 100,
    };
    opacity = 0;
    motion = 'swipe-out';
  } else if (input.swiping) {
    motion = 'drag';
  }
  return {
    y,
    scale,
    opacity,
    height,
    contentHidden,
    interactive: input.visible,
    motion,
    swipe: { x: input.swipeX, y: input.swipeY },
    swipeOutShift,
  };
}

/** The swipe amount of a drag: it follows an allowed direction, and a drag against one is dampened. */
export function sonnerSwipeAmount(
  axis: 'x' | 'y',
  delta: number,
  directions: ReadonlyArray<string>,
) {
  const [negative, positive] = axis === 'x' ? ['left', 'right'] : ['top', 'bottom'];
  const hasAny = directions.includes(negative ?? '') || directions.includes(positive ?? '');
  if (!hasAny) {
    return 0;
  }
  if (
    (directions.includes(negative ?? '') && delta < 0) ||
    (directions.includes(positive ?? '') && delta > 0)
  ) {
    return delta;
  }
  const dampened = delta * (1 / (1.5 + Math.abs(delta) / 20));
  return Math.abs(dampened) < Math.abs(delta) ? dampened : delta;
}

/** Whether a finished drag dismisses the toast: it is far enough or fast enough, in an allowed direction. */
export function sonnerSwipeDismisses(
  axis: 'x' | 'y',
  amount: number,
  elapsed: number,
  directions: ReadonlyArray<string>,
) {
  const [negative, positive] = axis === 'x' ? ['left', 'right'] : ['top', 'bottom'];
  const allowed = directions.includes((amount > 0 ? positive : negative) ?? '');
  const velocity = Math.abs(amount) / Math.max(1, elapsed);
  return allowed && (Math.abs(amount) >= sonner.swipeThreshold || velocity > 0.11);
}

/** The way a finished drag leaves: left or right on the x axis, up or down on the y axis. */
export function sonnerSwipeWay(axis: 'x' | 'y', amount: number): 'left' | 'right' | 'up' | 'down' {
  if (axis === 'x') {
    return amount > 0 ? 'right' : 'left';
  }
  return amount > 0 ? 'down' : 'up';
}

export type SonnerInsets = {
  readonly top: string | number;
  readonly right: string | number;
  readonly bottom: string | number;
  readonly left: string | number;
};

/** The `offset` option as an inset for each side; a side it leaves out keeps `fallback`. */
export function sonnerInsets(offset: SonnerOffset, fallback: number): SonnerInsets {
  if (typeof offset === 'object') {
    return {
      top: offset.top ?? fallback,
      right: offset.right ?? fallback,
      bottom: offset.bottom ?? fallback,
      left: offset.left ?? fallback,
    };
  }
  return { top: offset, right: offset, bottom: offset, left: offset };
}
