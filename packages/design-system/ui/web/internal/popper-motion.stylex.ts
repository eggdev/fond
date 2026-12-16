import * as stylex from '@stylexjs/stylex';

/*
 * Web only: how a popup grows from its trigger and where its positioner sits.
 * The native host draws a modal, so none of this reaches `styles/`, whose
 * generator runs every file there for native.
 */
const reduced = '@media (prefers-reduced-motion: reduce)';
const slide = 'calc(var(--spacing) * 2)';
const small = 'scale3d(0.95, 0.95, 0.95)';
const enterFromBottom = stylex.keyframes({
  from: { opacity: 0, transform: `translate3d(0, ${slide}, 0) ${small}` },
});
const enterFromTop = stylex.keyframes({
  from: { opacity: 0, transform: `translate3d(0, calc(${slide} * -1), 0) ${small}` },
});
const enterFromRight = stylex.keyframes({
  from: { opacity: 0, transform: `translate3d(${slide}, 0, 0) ${small}` },
});
const enterFromLeft = stylex.keyframes({
  from: { opacity: 0, transform: `translate3d(calc(${slide} * -1), 0, 0) ${small}` },
});
const exit = stylex.keyframes({ to: { opacity: 0, transform: small } });

/** A popup fades in and out and scales from 95%, and slides in from the trigger. */
export const motion = stylex.create({
  open: {
    animationDuration: { default: 'var(--speed-fade-out)', [reduced]: '0s' },
    animationTimingFunction: 'ease',
  },
  top: { animationName: { default: enterFromBottom, [reduced]: 'none' } },
  bottom: { animationName: { default: enterFromTop, [reduced]: 'none' } },
  left: { animationName: { default: enterFromRight, [reduced]: 'none' } },
  right: { animationName: { default: enterFromLeft, [reduced]: 'none' } },
  closed: {
    animationName: { default: exit, [reduced]: 'none' },
    animationDuration: { default: 'var(--speed-fade-out)', [reduced]: '0s' },
    animationTimingFunction: 'ease',
    animationFillMode: 'forwards',
  },
  slow: { animationDuration: { default: 'var(--speed-drawer)', [reduced]: '0s' } },
});

/**
 * The popup grows from the edge that faces the trigger, which Radix places by
 * `align`: the start, the middle or the end of that edge.
 */
export const origin = stylex.create({
  'top-start': { transformOrigin: '0% 100%' },
  'top-center': { transformOrigin: '50% 100%' },
  'top-end': { transformOrigin: '100% 100%' },
  'bottom-start': { transformOrigin: '0% 0%' },
  'bottom-center': { transformOrigin: '50% 0%' },
  'bottom-end': { transformOrigin: '100% 0%' },
  'left-start': { transformOrigin: '100% 0%' },
  'left-center': { transformOrigin: '100% 50%' },
  'left-end': { transformOrigin: '100% 100%' },
  'right-start': { transformOrigin: '0% 0%' },
  'right-center': { transformOrigin: '0% 50%' },
  'right-end': { transformOrigin: '0% 100%' },
});

/**
 * The kit's positioner is a manual popover, whose browser style paints a
 * background, a border and an overflow. The box stays clear and as wide as its
 * content, so a popup at the edge of the page keeps its width.
 */
export const positioner = stylex.create({
  box: {
    zIndex: 50,
    minWidth: 'max-content',
    margin: 0,
    padding: 0,
    borderWidth: 0,
    overflow: 'visible',
    backgroundColor: 'transparent',
    color: 'inherit',
  },
  /**
   * A closed tooltip's positioner hides at once. Holding `display` and the top
   * layer for the length of the fade lets the exit play.
   */
  hold: {
    transitionProperty: 'display, overlay',
    transitionBehavior: 'allow-discrete',
    transitionDuration: 'var(--speed-fade-out)',
  },
  holdSlow: { transitionDuration: 'var(--speed-drawer)' },
});
