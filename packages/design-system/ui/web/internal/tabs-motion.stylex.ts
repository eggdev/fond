import { color } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/*
 * Web only: the bar or pill that slides under the active tab, and the fade of
 * a panel. The native host fills or underlines the active tab and has no slide.
 *
 * `tabs-indicator.ts` writes `--tab-x` and `--tab-w`, the active tab's left
 * edge and width in pixels, on the list. The list draws the indicator in its
 * `::before`, so it needs no markup of its own. The slide moves `transform`
 * only. The width follows the active tab at once.
 */

// motion's spring `{ duration: 0.4, bounce: 0.15 }`, sampled: a small overshoot.
const spring =
  'linear(0, 0.053, 0.174, 0.319, 0.463, 0.593, 0.703, 0.791, 0.859, 0.909, 0.945, 0.97, 0.986, 0.996, 1.002, 1.005, 1.006, 1.006, 1.006, 1.005, 1.004, 1.003, 1.002, 1.002, 1)';

const slide = {
  content: '""',
  position: 'absolute',
  left: 0,
  width: 'var(--tab-w, 0px)',
  transform: 'translateX(var(--tab-x, 0px))',
  transitionProperty: 'transform',
  transitionDuration: 'calc(var(--speed-slow) * 4 / 3)',
  transitionTimingFunction: spring,
  pointerEvents: 'none',
} as const;

export const tabsMotion = stylex.create({
  /** `underline`: a bar the height of two pixels on the list's bottom edge, above its border. */
  bar: {
    '::before': {
      ...slide,
      bottom: 0,
      height: 'calc(var(--spacing) * 0.5)',
      backgroundColor: color.accent,
    },
  },
  /** `subtle`: a pill the height of the list, behind the tabs. */
  pill: {
    '::before': {
      ...slide,
      top: 0,
      bottom: 0,
      borderRadius: 'calc(var(--spacing) * 1.6)',
      backgroundColor: color.hover,
    },
  },
  /**
   * A panel that becomes active starts 4px low and clear; one that stops being
   * active leaves 4px high and clear while the next one comes in.
   */
  panel: {
    transitionProperty: 'opacity, transform',
    transitionDuration: 'calc(var(--speed-quick) * 4 / 3)',
    transitionTimingFunction: 'cubic-bezier(0.4, 0, 0.2, 1)',
    opacity: { default: 1, '[data-starting-style]': 0, '[data-ending-style]': 0 },
    transform: {
      default: 'none',
      '[data-starting-style]': 'translateY(calc(var(--spacing) * 1))',
      '[data-ending-style]': 'translateY(calc(var(--spacing) * -1))',
    },
  },
});
