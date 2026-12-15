import * as stylex from '@stylexjs/stylex';

/*
 * Web only: the hidden input of a one-time code field, stretched over its
 * slots as the `input-otp` library draws it, and the caret that blinks in
 * the active slot. The library injects most of these rules as a global
 * sheet; here StyleX owns each one.
 */
const blink = stylex.keyframes({
  '0%': { opacity: 1 },
  '20%': { opacity: 0 },
  '50%': { opacity: 0 },
  '70%': { opacity: 1 },
  '100%': { opacity: 1 },
});
const ios = '@supports (-webkit-touch-callout: none)';
const clear = { default: 'transparent', '::selection': 'transparent' } as const;
const autofill = {
  ':autofill': 'transparent !important',
  ':-webkit-autofill': 'transparent !important',
} as const;

export const inputOtpWeb = stylex.create({
  /** The `<noscript>` style and the container sit in one wrapper that draws no box. */
  contents: { display: 'contents' },
  /** The container takes no press; only the input does. */
  container: { cursor: 'text', userSelect: 'none', pointerEvents: 'none' },
  containerLocked: { cursor: 'default' },
  /** The box that holds the input over the slots. */
  field: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, pointerEvents: 'none' },
  input: {
    position: 'absolute',
    top: 0,
    right: { default: 0, [ios]: '1px !important' },
    bottom: 0,
    left: { default: 0, [ios]: '-1px !important' },
    display: 'flex',
    width: '100%',
    height: '100%',
    margin: 0,
    padding: 0,
    opacity: { default: 1, ':autofill': '0 !important', ':-webkit-autofill': '0 !important' },
    pointerEvents: 'all',
    color: { ...clear, ...autofill },
    WebkitTextFillColor: {
      default: null,
      ':autofill': 'transparent',
      ':-webkit-autofill': 'transparent',
    },
    backgroundColor: { ...clear, ...autofill },
    caretColor: 'transparent',
    borderWidth: 0,
    borderStyle: 'solid',
    borderColor: {
      default: 'transparent',
      ':autofill': 'transparent !important',
      ':-webkit-autofill': 'transparent !important',
    },
    outlineWidth: 0,
    outlineStyle: 'solid',
    outlineColor: 'transparent',
    boxShadow: {
      default: 'none',
      ':autofill': 'none !important',
      ':-webkit-autofill': 'none !important',
    },
    lineHeight: 1,
    letterSpacing: { default: '-.5em', [ios]: '-.6em !important' },
    fontWeight: { default: null, [ios]: '100 !important' },
    fontStretch: { default: null, [ios]: 'ultra-condensed' },
    fontOpticalSizing: { default: null, [ios]: 'none !important' },
    fontSize: 'var(--root-height, 16px)',
    fontFamily: 'monospace',
    fontVariantNumeric: 'tabular-nums',
    cursor: { default: null, ':disabled': 'not-allowed' },
  },
  /** A password manager's badge sits where the input ends: the input grows by the gutter and is clipped back. */
  pushed: { width: 'calc(100% + 40px)', clipPath: 'inset(0 40px 0 0)' },
  left: { textAlign: 'left' },
  center: { textAlign: 'center' },
  right: { textAlign: 'right' },
  caret: {
    animationName: { default: blink, '@media (prefers-reduced-motion: reduce)': 'none' },
    animationDuration: '1.25s',
    animationTimingFunction: 'ease-out',
    animationIterationCount: 'infinite',
  },
});
