import { color, shadow, size, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const REDUCED = '@media (prefers-reduced-motion: reduce)';
const HOVER = '@media (hover: hover)';
const QUICK = { default: 'var(--speed-quick)', [REDUCED]: '0s' } as const;
const EASE = 'var(--ease-out)';
const FOCUS_RING = { default: null, ':focus-visible': shadow.ring } as const;

const panelIn = stylex.keyframes({
  from: { opacity: 0, transform: 'translate3d(0, -6px, 0) scale(0.98)' },
  to: { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
});

/** The web-only enhancements of the advanced pickers: states, motion and the SVG goo. */
export const advancedPickersWeb = stylex.create({
  srOnly: {
    position: 'absolute',
    width: 1,
    height: 1,
    padding: 0,
    margin: -1,
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
    borderWidth: 0,
  },
  flush: { margin: 0 },
  bare: { margin: 0, padding: 0, borderWidth: 0, minWidth: 0 },
  gapTop: { marginTop: space[2] },
  // A control that presses in: a pointer or keyboard activation shrinks it a little.
  control: {
    cursor: 'pointer',
    userSelect: 'none',
    outlineStyle: 'none',
    boxShadow: FOCUS_RING,
    transitionProperty: 'background-color, border-color, box-shadow, transform',
    transitionDuration: QUICK,
    transitionTimingFunction: EASE,
    transform: { default: null, ':active': { default: 'scale(0.97)', [REDUCED]: 'none' } },
  },
  controlHover: {
    backgroundColor: { default: null, ':hover': { default: null, [HOVER]: color.hover } },
  },
  sendDisabled: { cursor: 'not-allowed', transform: 'none' },
  chipWrap: { position: 'relative', display: 'flex', flexDirection: 'column', flexShrink: 1 },
  field: {
    outlineStyle: 'none',
    boxShadow: FOCUS_RING,
    resize: 'none',
    color: { default: color.fg, '::placeholder': color.fgMuted },
  },
  searchFrame: {
    boxShadow: { default: null, ':focus-within': shadow.ring },
    transitionProperty: 'box-shadow',
    transitionDuration: QUICK,
  },
  searchInput: { outlineStyle: 'none', boxShadow: FOCUS_RING },
  panel: {
    transformOrigin: 'top left',
    animationName: { default: panelIn, [REDUCED]: 'none' },
    animationDuration: { default: 'var(--speed-fade-out)', [REDUCED]: '0s' },
    animationTimingFunction: EASE,
  },
  listScroll: {
    maxHeight: 'calc(var(--spacing) * 56)',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
  },
  option: {
    cursor: 'pointer',
    userSelect: 'none',
    transitionProperty: 'background-color',
    transitionDuration: QUICK,
    transitionTimingFunction: EASE,
  },
  settingOption: {
    cursor: 'pointer',
    transitionProperty: 'background-color',
    transitionDuration: QUICK,
    boxShadow: { default: null, ':focus-within': shadow.ring },
  },
  // Gooey dropdown: the trigger and menu sit over two blobs that a blur and a
  // contrast filter fuse, so the menu looks poured out of the trigger.
  gooRoot: { position: 'relative', minHeight: 'calc(var(--spacing) * 56)' },
  gooFilterSvg: { position: 'absolute', width: 0, height: 0 },
  gooBlobLayer: {
    position: 'absolute',
    insetInline: 0,
    top: 0,
    height: 'calc(var(--spacing) * 52)',
    pointerEvents: 'none',
    zIndex: 0,
  },
  gooTriggerShape: {
    position: 'absolute',
    insetInline: 0,
    top: 0,
    height: size.control,
    borderRadius: 'var(--radius-control)',
    backgroundColor: color.surfaceRaised,
  },
  gooDrip: {
    position: 'absolute',
    insetInline: 0,
    backgroundColor: color.surfaceRaised,
    transitionProperty: 'top, height, border-radius',
    transitionDuration: { default: 'var(--speed-slow)', [REDUCED]: '0s' },
    transitionTimingFunction: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
  },
  gooTrigger: {
    position: 'relative',
    zIndex: 10,
    width: '100%',
    textAlign: 'start',
    cursor: 'pointer',
    outlineStyle: 'none',
    boxShadow: FOCUS_RING,
    transitionProperty: 'background-color, border-color, box-shadow',
    transitionDuration: QUICK,
    transitionTimingFunction: EASE,
  },
  gooChevron: {
    display: 'inline-flex',
    color: color.fgMuted,
    transitionProperty: 'transform',
    transitionDuration: QUICK,
    transitionTimingFunction: EASE,
  },
  gooChevronOpen: { transform: 'rotate(180deg)' },
  gooMenu: {
    position: 'absolute',
    insetInline: 0,
    top: 'calc(var(--spacing) * 12)',
    zIndex: 20,
    marginTop: 0,
    outlineStyle: 'none',
    backgroundColor: color.transparent,
    borderColor: color.transparent,
    transformOrigin: 'top center',
    animationName: { default: panelIn, [REDUCED]: 'none' },
    animationDuration: QUICK,
    animationTimingFunction: EASE,
  },
  gooOption: {
    cursor: 'default',
    userSelect: 'none',
    transitionProperty: 'background-color',
    transitionDuration: QUICK,
  },
  gooCheck: {
    display: 'inline-flex',
    width: space[4],
    height: space[4],
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  // Wheel picker.
  wpColumn: {
    outlineStyle: 'none',
    userSelect: 'none',
    boxShadow: { default: null, ':focus-visible': shadow.ring },
  },
  wpRow: {
    cursor: 'pointer',
    transitionProperty: 'opacity, background-color',
    transitionDuration: QUICK,
    transitionTimingFunction: EASE,
  },
});
