import { color, radius, shadow, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const REDUCED = '@media (prefers-reduced-motion: reduce)';

const menuIn = stylex.keyframes({
  from: { opacity: 0, transform: 'scale(0.96)' },
  to: { opacity: 1, transform: 'scale(1)' },
});

const tabPanelIn = stylex.keyframes({
  from: { opacity: 0, transform: 'translate3d(0, 4px, 0)' },
  to: { opacity: 1, transform: 'translate3d(0, 0, 0)' },
});

export const ixNavOverlaysWeb = stylex.create({
  contents: { display: 'contents' },
  contextTrigger: {
    outlineStyle: 'none',
    touchAction: 'manipulation',
    boxShadow: { default: null, ':focus-visible': shadow.ring },
  },
  contextMenu: {
    position: 'fixed',
    zIndex: 60,
    overflowY: 'auto',
    overscrollBehavior: 'contain',
    outlineStyle: 'none',
    transformOrigin: 'top left',
    animationName: { default: menuIn, [REDUCED]: 'none' },
    animationDuration: { default: 'var(--speed-quick)', [REDUCED]: 'var(--speed-instant)' },
    animationTimingFunction: 'var(--ease-out)',
  },
  contextItem: {
    cursor: 'default',
    userSelect: 'none',
    textAlign: 'left',
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': shadow.ring },
    transitionProperty: 'background-color, color',
    transitionDuration: { default: 'var(--speed-quick)', [REDUCED]: 'var(--speed-instant)' },
    transitionTimingFunction: 'var(--ease-out)',
  },
  truncate: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  paletteLayer: {
    position: 'fixed',
    inset: 0,
    zIndex: 50,
  },
  paletteBackdrop: {
    backdropFilter: 'blur(var(--spacing))',
  },
  palettePanelWrap: {
    position: 'relative',
    display: 'flex',
    width: '100%',
    justifyContent: 'center',
  },
  paletteInput: {
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': shadow.ring },
  },
  paletteList: {
    margin: 0,
    listStyle: 'none',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
    outlineStyle: 'none',
  },
  paletteOption: {
    cursor: 'default',
    userSelect: 'none',
  },
  tabsListIndicator: {
    '::before': {
      content: '""',
      position: 'absolute',
      top: space[1],
      bottom: 0,
      left: 0,
      width: 'var(--ix-tab-w, 0px)',
      transform: 'translateX(var(--ix-tab-x, 0px))',
      borderTopLeftRadius: radius.control,
      borderTopRightRadius: radius.control,
      borderWidth: 1,
      borderBottomWidth: 0,
      borderStyle: 'solid',
      borderColor: color.line,
      backgroundColor: color.surface,
      pointerEvents: 'none',
      transitionProperty: 'transform, width',
      transitionDuration: { default: 'var(--speed-regular)', [REDUCED]: 'var(--speed-instant)' },
      transitionTimingFunction: 'var(--ease-out)',
    },
  },
  tabButton: {
    cursor: 'pointer',
    userSelect: 'none',
    outlineStyle: 'none',
    zIndex: 1,
    transitionProperty: 'color, background-color',
    transitionDuration: { default: 'var(--speed-quick)', [REDUCED]: 'var(--speed-instant)' },
    transitionTimingFunction: 'var(--ease-out)',
    boxShadow: { default: null, ':focus-visible': shadow.ring },
  },
  tabButtonIdle: {
    backgroundColor: {
      default: color.transparent,
      ':hover': { default: null, '@media (hover: hover)': color.hover },
    },
    color: {
      default: color.fgMuted,
      ':hover': { default: null, '@media (hover: hover)': color.fg },
    },
  },
  tabButtonDisabled: {
    cursor: 'default',
  },
  tabPanel: {
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': shadow.ring },
    animationName: { default: tabPanelIn, [REDUCED]: 'none' },
    animationDuration: { default: 'var(--speed-quick)', [REDUCED]: 'var(--speed-instant)' },
    animationTimingFunction: 'var(--ease-out)',
  },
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
});
