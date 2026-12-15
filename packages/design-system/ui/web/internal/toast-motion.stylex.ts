import * as stylex from '@stylexjs/stylex';

// The web half of the shadcn toast: tailwindcss-animate's enter and exit
// keyframes, the viewport's responsive placement and the close button that
// shows while the toast is hovered or focused. None of it is native.

const enter = stylex.keyframes({
  from: { transform: 'translate3d(0, var(--toast-enter-y), 0)' },
  to: { transform: 'translate3d(0, 0, 0)' },
});
const exit = stylex.keyframes({
  from: { opacity: 1, transform: 'translate3d(var(--toast-exit-from), 0, 0)' },
  to: { opacity: 0.8, transform: 'translate3d(100%, 0, 0)' },
});

const tablet = '@media (min-width: 640px)';
/** A collapsed stack spreads on hover, so it collapses only where a pointer can hover. */
const hoverable = '@media (min-width: 640px) and (hover: hover)';
const wide = '@media (min-width: 768px)';
const reduced = '@media (prefers-reduced-motion: reduce)';
const hover = '@media (hover: hover)';
const speed = { default: '150ms', [reduced]: '0s' } as const;

export const toastMarker = stylex.defaultMarker();

export const toastWeb = stylex.create({
  /** `fixed top-0 z-[100] flex max-h-screen w-full flex-col-reverse p-4 sm:bottom-0 sm:right-0 sm:top-auto sm:flex-col md:max-w-[26.25rem]`. */
  viewport: {
    position: 'fixed',
    top: { default: 'calc(0px + env(safe-area-inset-top, 0px))', [tablet]: 'auto' },
    bottom: { default: null, [tablet]: 'calc(0px + env(safe-area-inset-bottom, 0px))' },
    left: { default: 0, [tablet]: 'auto' },
    right: { default: 0, [tablet]: 'calc(0px + env(safe-area-inset-right, 0px))' },
    zIndex: 100,
    display: 'flex',
    flexDirection: { default: 'column-reverse', [tablet]: 'column' },
    maxHeight: '100dvh',
    maxWidth: { default: null, [wide]: '26.25rem' },
    margin: 0,
    listStyle: 'none',
    boxSizing: 'border-box',
    outline: 'none',
  },
  /** `group pointer-events-auto relative ...`. */
  card: {
    pointerEvents: 'auto',
    boxSizing: 'border-box',
    touchAction: 'none',
    userSelect: 'none',
    outline: 'none',
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring)' },
    transitionProperty: 'transform, opacity',
    transitionDuration: speed,
    transitionTimingFunction: 'cubic-bezier(0.4, 0, 0.2, 1)',
  },
  open: {
    animationName: { default: enter, [reduced]: 'none' },
    animationDuration: speed,
    animationTimingFunction: 'ease',
    '--toast-enter-y': { default: '-100%', [tablet]: '100%' },
  },
  closed: {
    animationName: { default: exit, [reduced]: 'none' },
    animationDuration: speed,
    animationTimingFunction: 'ease',
    '--toast-exit-from': '0px',
  },
  /** `data-swipe=move`: it follows the pointer with no transition. */
  moving: { transitionProperty: 'none' },
  /** `data-swipe=cancel`: it goes back to rest. */
  settled: { transform: 'translateX(0)' },
  /** `data-swipe=end`: it leaves from where the pointer let go. */
  ended: {
    animationName: { default: exit, [reduced]: 'none' },
    animationDuration: speed,
    animationTimingFunction: 'ease',
  },
  action: {
    color: 'inherit',
    outline: 'none',
    boxSizing: 'border-box',
    transitionProperty: 'background-color',
    transitionDuration: speed,
    backgroundColor: { default: null, ':hover': { default: null, [hover]: 'var(--hover)' } },
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring)' },
  },
  actionDestructive: {
    backgroundColor: { default: null, ':hover': { default: null, [hover]: 'var(--danger)' } },
    borderColor: { default: null, ':hover': { default: null, [hover]: 'var(--danger)' } },
  },
  /** `opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100`. */
  close: {
    opacity: {
      default: 0,
      '@media (hover: none)': 1,
      ':focus': 1,
      ':focus-visible': 1,
      [stylex.when.ancestor(':hover', toastMarker)]: 1,
    },
    color: { default: null, ':hover': { default: null, [hover]: 'var(--fg)' } },
    outline: 'none',
    boxSizing: 'border-box',
    transitionProperty: 'opacity, color',
    transitionDuration: speed,
    boxShadow: { default: null, ':focus': 'var(--shadow-ring)' },
  },
  closeDestructive: {
    color: { default: null, ':hover': { default: null, [hover]: 'var(--on-accent)' } },
  },
  /**
   * An explicit `position`, from a tablet up. A phone keeps the full-width
   * stack at the top, inside the safe area, as Sonner does.
   */
  'top-left': {
    top: { default: null, [tablet]: 0 },
    bottom: { default: null, [tablet]: 'auto' },
    left: { default: null, [tablet]: 0 },
    right: { default: null, [tablet]: 'auto' },
    flexDirection: { default: null, [tablet]: 'column' },
  },
  'top-center': {
    top: { default: null, [tablet]: 0 },
    bottom: { default: null, [tablet]: 'auto' },
    left: { default: null, [tablet]: 0 },
    right: { default: null, [tablet]: 0 },
    marginInline: { default: null, [tablet]: 'auto' },
    flexDirection: { default: null, [tablet]: 'column' },
  },
  'top-right': {
    top: { default: null, [tablet]: 0 },
    bottom: { default: null, [tablet]: 'auto' },
    left: { default: null, [tablet]: 'auto' },
    right: { default: null, [tablet]: 0 },
    flexDirection: { default: null, [tablet]: 'column' },
  },
  'bottom-left': {
    top: { default: null, [tablet]: 'auto' },
    bottom: { default: null, [tablet]: 0 },
    left: { default: null, [tablet]: 0 },
    right: { default: null, [tablet]: 'auto' },
    flexDirection: { default: null, [tablet]: 'column-reverse' },
  },
  'bottom-center': {
    top: { default: null, [tablet]: 'auto' },
    bottom: { default: null, [tablet]: 0 },
    left: { default: null, [tablet]: 0 },
    right: { default: null, [tablet]: 0 },
    marginInline: { default: null, [tablet]: 'auto' },
    flexDirection: { default: null, [tablet]: 'column-reverse' },
  },
  'bottom-right': {
    top: { default: null, [tablet]: 'auto' },
    bottom: { default: null, [tablet]: 0 },
    left: { default: null, [tablet]: 'auto' },
    right: { default: null, [tablet]: 0 },
    flexDirection: { default: null, [tablet]: 'column-reverse' },
  },
  /**
   * A collapsed stack, where a pointer can hover: every toast in one grid
   * cell, the newest in front. A touch screen has no hover to spread it, so
   * its toasts stay a list, each one readable with its action.
   */
  stacked: {
    display: { default: null, [hoverable]: 'grid' },
    alignItems: { default: null, [hoverable]: 'end' },
  },
  stackedTop: { alignItems: { default: null, [hoverable]: 'start' } },
  inStack: { gridArea: { default: null, [hoverable]: '1 / 1' } },
  front: { zIndex: 3 },
  /** The toasts behind the newest peek out by 10px each and shrink by 5%. */
  behind1: {
    zIndex: 2,
    // A card behind peeks out by its edge only: clipped to a short toast's height, and set
    // against the front card's far edge, so it peeks past a front card of any height.
    alignSelf: { default: null, [hoverable]: 'start' },
    maxHeight: { default: null, [hoverable]: 'calc(var(--spacing) * 16)' },
    overflow: { default: null, [hoverable]: 'hidden' },
    transform: {
      default: null,
      [hoverable]: 'translateY(calc(var(--spacing) * -2.5)) scale(0.95)',
    },
  },
  behind2: {
    zIndex: 1,
    alignSelf: { default: null, [hoverable]: 'start' },
    maxHeight: { default: null, [hoverable]: 'calc(var(--spacing) * 16)' },
    overflow: { default: null, [hoverable]: 'hidden' },
    transform: { default: null, [hoverable]: 'translateY(calc(var(--spacing) * -5)) scale(0.9)' },
  },
  behind1Top: {
    alignSelf: { default: null, [hoverable]: 'end' },
    transform: { default: null, [hoverable]: 'translateY(calc(var(--spacing) * 2.5)) scale(0.95)' },
  },
  behind2Top: {
    alignSelf: { default: null, [hoverable]: 'end' },
    transform: { default: null, [hoverable]: 'translateY(calc(var(--spacing) * 5)) scale(0.9)' },
  },
  /** Past the third, a collapsed stack shows no more cards, so none paints over another. */
  beyond: {
    opacity: { default: null, [hoverable]: 0 },
    pointerEvents: { default: null, [hoverable]: 'none' },
  },
  /** A toast behind the newest fades, so the stack reads as one card; it spreads to be read. */
  muted: { opacity: { default: null, [hoverable]: { default: 0.6, [reduced]: 1 } } },
  hidden: {
    position: 'fixed',
    border: 0,
    width: 1,
    height: 1,
    padding: 0,
    margin: -1,
    overflow: 'hidden',
    clip: 'rect(0, 0, 0, 0)',
    whiteSpace: 'nowrap',
  },
});
