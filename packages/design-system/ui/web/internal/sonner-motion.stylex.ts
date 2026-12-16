import { color } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/*
 * Web only: where the toaster sits, how a toast moves, and the spinner. The
 * transform, opacity and height of a toast come inline from `sonnerFrame`;
 * these rules say how they tween. Native draws none of this.
 */
const small = 'media (max-width: 600px)';
const phone = `@${small}` as const;
const reduced = '@media (prefers-reduced-motion: reduce)';
const hover = '@media (hover: hover)';
const fadeIn = stylex.keyframes({
  '0%': { opacity: 0, transform: 'scale(0.8)' },
  '100%': { opacity: 1, transform: 'scale(1)' },
});
const fadeOut = stylex.keyframes({
  '0%': { opacity: 1, transform: 'scale(1)' },
  '100%': { opacity: 0, transform: 'scale(0.8)' },
});
const spin = stylex.keyframes({ '0%': { opacity: 1 }, '100%': { opacity: 0.15 } });

export const sonnerWeb = stylex.create({
  /** The `<ol>` of one position: fixed to the viewport, as wide as a toast. */
  toaster: {
    position: 'fixed',
    boxSizing: 'border-box',
    width: { default: 'calc(var(--spacing) * 89)', [phone]: 'auto' },
    margin: 0,
    padding: 0,
    listStyle: 'none',
    outline: 'none',
    zIndex: 400,
    transitionProperty: { default: 'transform', [reduced]: 'none' },
    transitionDuration: 'var(--speed-slow)',
    transitionTimingFunction: 'ease',
  },
  right: {
    right: { default: 'calc(var(--spacing) * 6)', [phone]: 'calc(var(--spacing) * 4)' },
    left: { default: null, [phone]: 'calc(var(--spacing) * 4)' },
  },
  left: {
    left: { default: 'calc(var(--spacing) * 6)', [phone]: 'calc(var(--spacing) * 4)' },
    right: { default: null, [phone]: 'calc(var(--spacing) * 4)' },
  },
  center: {
    left: { default: '50%', [phone]: 'calc(var(--spacing) * 4)' },
    right: { default: null, [phone]: 'calc(var(--spacing) * 4)' },
    transform: { default: 'translateX(-50%)', [phone]: 'none' },
  },
  top: { top: 'max(calc(var(--spacing) * 6), env(safe-area-inset-top))' },
  bottom: { bottom: 'max(calc(var(--spacing) * 6), env(safe-area-inset-bottom))' },
  /** One toast, held at the edge it stacks from; the frame moves it. */
  toast: {
    position: 'absolute',
    boxSizing: 'border-box',
    outline: 'none',
    overflowWrap: 'anywhere',
    touchAction: 'none',
    userSelect: { default: null, ':active': 'none' },
    transitionProperty: { default: 'transform, opacity', [reduced]: 'opacity' },
    transitionDuration: 'var(--speed-slow), var(--speed-slow)',
    boxShadow: { default: null, ':focus-visible': '0 0 0 2px rgb(0 0 0 / 20%)' },
  },
  /** On a phone a toast fills the toaster's inset width cleanly. */
  phoneWidth: {
    width: { default: 'calc(var(--spacing) * 89)', [phone]: '100%' },
  },
  toastTop: { top: 0 },
  toastBottom: { bottom: 0 },
  toastRight: { right: 0 },
  toastLeft: { left: 0 },
  toastCenter: { left: 0, right: 0 },
  /** `data-visible=false`: past the visible toasts, a toast takes no press. */
  hidden: { pointerEvents: 'none' },
  /** The children of a toast tween their opacity, and hide in a closed stack behind the front. */
  child: { transitionProperty: 'opacity', transitionDuration: 'var(--speed-slow)' },
  childHidden: { opacity: 0 },
  closeButton: {
    transform: 'translate(-35%, -35%)',
    transitionProperty: 'opacity, background-color, border-color',
    transitionDuration: {
      default: '100ms, var(--speed-regular), var(--speed-regular)',
      [reduced]: '0s',
    },
    backgroundColor: {
      default: color.onAccent,
      ':hover': { default: null, [hover]: color.fg },
    },
  },
  button: {
    outline: 'none',
    boxShadow: { default: null, ':focus-visible': '0 0 0 2px rgb(0 0 0 / 40%)' },
  },
  loader: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    transformOrigin: 'center',
    transitionProperty: 'opacity, transform',
    transitionDuration: 'var(--speed-regular)',
  },
  loaderHidden: { opacity: 0, transform: 'scale(0.8) translate(-50%, -50%)' },
  loadingWrapper: {
    position: 'absolute',
    inset: 0,
    zIndex: 10,
    height: 'calc(var(--spacing) * 4)',
    width: 'calc(var(--spacing) * 4)',
  },
  loadingGone: {
    transformOrigin: 'center',
    animationName: { default: fadeOut, [reduced]: 'none' },
    animationDuration: 'var(--speed-regular)',
    animationTimingFunction: 'ease',
    animationFillMode: 'forwards',
  },
  spinner: {
    position: 'relative',
    top: '50%',
    left: '50%',
    height: 'calc(var(--spacing) * 4)',
    width: 'calc(var(--spacing) * 4)',
    opacity: 0.6,
  },
  bar: {
    position: 'absolute',
    top: '-3.9%',
    left: '-10%',
    height: '8%',
    width: '24%',
    borderRadius: 6,
    backgroundColor: color.bg,
    animationName: { default: spin, [reduced]: 'none' },
    animationDuration: '1.2s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  /** A promise toast's icon fades in when it replaces the spinner. */
  iconFade: {
    opacity: 0,
    transform: 'scale(0.8)',
    transformOrigin: 'center',
    animationName: { default: fadeIn, [reduced]: 'none' },
    animationDuration: 'var(--speed-slow)',
    animationTimingFunction: 'ease',
    animationFillMode: 'forwards',
  },
});
