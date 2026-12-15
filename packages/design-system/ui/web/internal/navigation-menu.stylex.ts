import { color, font, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/*
 * Web only: Radix's navigation menu as the source draws it. The panels, the
 * viewport and the indicator are keyed to `data-state` and `data-motion`, as
 * tailwind-animate's `animate-in` and `animate-out` classes are.
 */
const slide = 'calc(var(--spacing) * 52)';
const mix = 'color-mix(in oklab, var(--hover) 50%, transparent)';
const zoomIn = stylex.keyframes({ from: { transform: 'scale3d(0.9, 0.9, 0.9)' } });
const zoomOut = stylex.keyframes({ to: { transform: 'scale3d(0.95, 0.95, 0.95)' } });
const fadeIn = stylex.keyframes({ from: { opacity: 0 } });
const fadeOut = stylex.keyframes({ to: { opacity: 0 } });
const fromRight = stylex.keyframes({
  from: { opacity: 0, transform: `translate3d(${slide}, 0, 0)` },
});
const fromLeft = stylex.keyframes({
  from: { opacity: 0, transform: `translate3d(calc(${slide} * -1), 0, 0)` },
});
const toRight = stylex.keyframes({ to: { opacity: 0, transform: `translate3d(${slide}, 0, 0)` } });
const toLeft = stylex.keyframes({
  to: { opacity: 0, transform: `translate3d(calc(${slide} * -1), 0, 0)` },
});

const reduced = '@media (prefers-reduced-motion: reduce)';
const hover = '@media (hover: hover)';
const duration = {
  animationDuration: { default: 'var(--speed-fade-out)', [reduced]: '0s' },
  animationTimingFunction: 'ease',
} as const;

export const navigationMenu = stylex.create({
  root: {
    position: 'relative',
    zIndex: 10,
    display: 'flex',
    maxWidth: 'max-content',
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: '0%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: { position: 'relative' },
  list: {
    display: 'flex',
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: '0%',
    listStyleType: 'none',
    alignItems: 'center',
    justifyContent: 'center',
    margin: 0,
    padding: 0,
  },
  item: { marginInlineEnd: { default: 0, ':not(:last-child)': space[1] } },
  /** A vertical list stacks its items, `space-y-1` apart. */
  listVertical: { flexDirection: 'column', alignItems: 'flex-start' },
  itemVertical: { marginTop: { default: 0, ':not(:first-child)': space[1] } },
  trigger: {
    display: 'inline-flex',
    height: space[10],
    width: 'max-content',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 'calc(var(--spacing) * 1.5)',
    borderWidth: 0,
    backgroundColor: {
      default: color.bg,
      ':hover': { default: null, [hover]: color.hover },
      ':focus': color.hover,
    },
    // Disabled: the disabled label, never opacity; it takes no pointer, so no hover fill.
    color: { default: color.fg, ':disabled': color.disabledFg },
    paddingInline: space[4],
    paddingBlock: space[2],
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    fontWeight: weight.medium,
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring)' },
    cursor: 'default',
    transitionProperty: 'color, background-color',
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
    pointerEvents: { default: null, ':disabled': 'none' },
  },
  /** The trigger of the open item, and a link to the page being shown. */
  lit: {
    backgroundColor: {
      default: mix,
      ':hover': { default: null, [hover]: mix },
      ':focus': mix,
    },
  },
  chevron: {
    position: 'relative',
    top: 1,
    marginInlineStart: space[1],
    width: space[3],
    height: space[3],
    transitionProperty: 'transform',
    transitionDuration: 'calc(var(--speed-quick) * 4 / 3)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  chevronOpen: { transform: 'rotate(180deg)' },
  /** A panel: on top of the viewport's origin, sliding from the side it comes from. */
  content: {
    position: { default: null, '@media (min-width: 768px)': 'absolute' },
    top: 0,
    width: { default: '100%', '@media (min-width: 768px)': 'auto' },
  },
  /** The root's panels start at the viewport's edge; a sub menu's start where `className` puts them. */
  contentOrigin: { left: 0 },
  motionFromEnd: {
    animationName: { default: `${fadeIn}, ${fromRight}`, [reduced]: 'none' },
    ...duration,
  },
  motionFromStart: {
    animationName: { default: `${fadeIn}, ${fromLeft}`, [reduced]: 'none' },
    ...duration,
  },
  motionToEnd: {
    animationName: { default: `${fadeOut}, ${toRight}`, [reduced]: 'none' },
    ...duration,
  },
  motionToStart: {
    animationName: { default: `${fadeOut}, ${toLeft}`, [reduced]: 'none' },
    ...duration,
  },
  /** Where the viewport sits: under the root, from its left edge. */
  viewportBox: {
    position: 'absolute',
    left: 0,
    top: '100%',
    display: 'flex',
    justifyContent: 'center',
  },
  viewport: {
    position: 'relative',
    marginTop: 'calc(var(--spacing) * 1.5)',
    height: 'var(--nm-viewport-height)',
    width: { default: '100%', '@media (min-width: 768px)': 'var(--nm-viewport-width)' },
    boxSizing: 'border-box',
    overflow: 'hidden',
    borderRadius: 'calc(var(--spacing) * 1.5)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surfaceRaised,
    color: color.fg,
    boxShadow: 'var(--elevation-raised)',
    transformOrigin: 'top',
  },
  viewportOpen: { animationName: { default: zoomIn, [reduced]: 'none' }, ...duration },
  viewportClosed: { animationName: { default: zoomOut, [reduced]: 'none' }, ...duration },
  indicator: {
    top: '100%',
    zIndex: 1,
    display: 'flex',
    height: 'calc(var(--spacing) * 1.5)',
    alignItems: 'flex-end',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  indicatorVisible: { animationName: { default: fadeIn, [reduced]: 'none' }, ...duration },
  indicatorHidden: { animationName: { default: fadeOut, [reduced]: 'none' }, ...duration },
  arrow: {
    position: 'relative',
    top: '60%',
    width: space[2],
    height: space[2],
    transform: 'rotate(45deg)',
    borderTopLeftRadius: 'calc(var(--spacing) * 1)',
    backgroundColor: color.line,
  },
});
