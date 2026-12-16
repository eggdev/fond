import { color } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const reduced = '@media (prefers-reduced-motion: reduce)';
const hoverBg = { default: null, '@media (hover: hover)': color.hover } as const;
const focusRing = { default: null, ':focus-visible': 'var(--shadow-ring)' } as const;

const spin = stylex.keyframes({
  to: { transform: 'rotate(360deg)' },
});

const menuIn = stylex.keyframes({
  from: { opacity: 0, transform: 'translateY(0.375rem) scale(0.98)' },
  to: { opacity: 1, transform: 'translateY(0) scale(1)' },
});

const pulse = stylex.keyframes({
  '0%, 100%': { opacity: 1 },
  '50%': { opacity: 0.55 },
});

export const aiAgentInputWeb = stylex.create({
  frame: {
    borderColor: { default: null, ':focus-within': color.focus },
    boxShadow: { default: null, ':focus-within': 'var(--shadow-ring)' },
    transitionProperty: 'border-color, box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
  field: {
    outlineStyle: 'none',
    resize: 'none',
    overflowY: 'auto',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
    color: { default: color.fg, '::placeholder': color.fgMuted },
  },
  enhancingText: {
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
    animationName: { default: pulse, [reduced]: 'none' },
    animationDuration: '1.6s',
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
  },
  chipName: {
    maxWidth: 'calc(var(--spacing) * 38)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  chipRemove: {
    cursor: 'pointer',
    outlineStyle: 'none',
    backgroundColor: { default: null, ':hover': hoverBg },
    color: { default: null, ':hover': { default: null, '@media (hover: hover)': color.fg } },
    boxShadow: focusRing,
    transitionProperty: 'background-color, color, box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
  skillPillRemove: {
    cursor: 'pointer',
    outlineStyle: 'none',
    backgroundColor: { default: null, ':hover': hoverBg },
    boxShadow: focusRing,
    transitionProperty: 'background-color, box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
  iconBtn: {
    cursor: 'pointer',
    outlineStyle: 'none',
    backgroundColor: { default: null, ':hover': hoverBg },
    boxShadow: focusRing,
    transitionProperty: 'background-color, color, transform, box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
  plusIcon: {
    display: 'inline-flex',
    transitionProperty: 'transform',
    transitionDuration: 'var(--speed-regular)',
  },
  plusIconOpen: {
    transform: { default: 'rotate(45deg)', [reduced]: 'none' },
  },
  pill: {
    cursor: 'pointer',
    outlineStyle: 'none',
    whiteSpace: 'nowrap',
    backgroundColor: { default: null, ':hover': hoverBg },
    boxShadow: focusRing,
    transitionProperty: 'background-color, color, box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
  sendActive: {
    backgroundColor: {
      default: color.accent,
      ':hover': { default: color.accent, '@media (hover: hover)': color.accentHover },
    },
  },
  sendDisabled: {
    cursor: 'default',
  },
  spinner: {
    display: 'inline-flex',
    animationName: { default: spin, [reduced]: 'none' },
    animationDuration: '0.7s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  menu: {
    position: 'absolute',
    bottom: 'calc(100% + 0.25rem)',
    left: 0,
    zIndex: 20,
    transformOrigin: 'bottom left',
    animationName: { default: menuIn, [reduced]: 'none' },
    animationDuration: 'var(--speed-regular)',
    animationTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
    animationFillMode: 'both',
  },
  menuFlyout: {
    position: 'absolute',
    top: '-0.1875rem',
    left: 'calc(100% + 0.375rem)',
    width: 'calc(var(--spacing) * 42)',
    zIndex: 25,
  },
  menuPopover: {
    position: 'absolute',
    top: '-0.1875rem',
    left: 'calc(100% + 0.375rem)',
    width: 'calc(var(--spacing) * 50)',
    zIndex: 30,
    pointerEvents: 'none',
  },
  slashMenu: {
    position: 'absolute',
    bottom: 'calc(100% + 0.5rem)',
    left: 0,
    zIndex: 25,
    transformOrigin: 'bottom left',
    animationName: { default: menuIn, [reduced]: 'none' },
    animationDuration: 'var(--speed-regular)',
    animationTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
    animationFillMode: 'both',
  },
  menuItem: {
    cursor: 'pointer',
    outlineStyle: 'none',
    backgroundColor: { default: null, ':hover': hoverBg },
    boxShadow: focusRing,
    transitionProperty: 'background-color, box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
  menuName: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  noticeAction: {
    cursor: 'pointer',
    outlineStyle: 'none',
    backgroundColor: { default: null, ':hover': hoverBg },
    boxShadow: focusRing,
    transitionProperty: 'background-color, box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
});
