import { color } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/*
 * Web only: the pill that glides to the hovered or current item, and the pop
 * of a count badge. The native host fills the current item and has neither.
 *
 * `sidebar-nav-pill.ts` writes `--pill-y` and `--pill-h`, the item's top edge
 * and height in pixels from the list, and `--pill-o`, which is 1 once the
 * pill has a place. The glide moves `transform` only.
 */
const reduced = '@media (prefers-reduced-motion: reduce)';
const popIn = stylex.keyframes({
  from: { opacity: 0, transform: 'scale(0.85)' },
  to: { opacity: 1, transform: 'scale(1)' },
});

export const sidebarNavMotion = stylex.create({
  pill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 'var(--pill-h, 0px)',
    borderRadius: 'calc(var(--spacing) * 1.75)',
    backgroundColor: color.hover,
    opacity: 'var(--pill-o, 0)',
    transform: 'translateY(var(--pill-y, 0px))',
    pointerEvents: 'none',
    transitionProperty: 'transform, opacity',
    transitionDuration: 'calc(var(--speed-regular) * 1.1)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  pop: {
    animationName: { default: popIn, [reduced]: 'none' },
    animationDuration: { default: 'calc(var(--speed-slow) * 5 / 6)', [reduced]: '0s' },
    animationTimingFunction: 'var(--ease-out)',
    animationFillMode: 'both',
  },
});

/*
 * Web only: the quick-add sits over the right end of its item, which keeps
 * room for it, so it never covers the count badge. Hidden, it takes no
 * pointer, so a click on the row's edge still opens the destination.
 */
export const sidebarNavAdd = stylex.create({
  add: {
    position: 'absolute',
    right: 'calc(var(--spacing) * 2)',
    zIndex: 11,
    borderWidth: 0,
    pointerEvents: 'none',
    opacity: { default: 0, ':focus-visible': 1 },
  },
  shown: { pointerEvents: 'auto' },
  room: { paddingRight: 'calc(var(--spacing) * 7.5)' },
});
