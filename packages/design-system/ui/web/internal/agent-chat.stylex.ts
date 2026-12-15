import { color } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const reduced = '@media (prefers-reduced-motion: reduce)';
const hover = { default: null, '@media (hover: hover)': color.hover } as const;
const focusRing = { default: null, ':focus-visible': 'var(--shadow-ring)' } as const;

const fadeUp = stylex.keyframes({
  from: { opacity: 0, transform: 'translateY(0.375rem)' },
  to: { opacity: 1, transform: 'translateY(0)' },
});

export const agentChatWeb = stylex.create({
  tab: {
    cursor: 'pointer',
    outlineStyle: 'none',
    backgroundColor: { default: null, ':hover': hover },
    color: { default: null, ':hover': { default: null, '@media (hover: hover)': color.fg } },
    boxShadow: focusRing,
    transitionProperty: 'background-color, color, box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
  thread: {
    overflowY: 'auto',
    outlineStyle: 'none',
    boxShadow: focusRing,
  },
  entryEnter: {
    animationName: { default: fadeUp, [reduced]: 'none' },
    animationDuration: '320ms',
    animationTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
    animationFillMode: 'both',
  },
  resolving: {
    filter: { default: 'blur(0.5px)', [reduced]: 'none' },
    transform: { default: 'scale(0.985)', [reduced]: 'none' },
    transformOrigin: 'top left',
    transitionProperty: 'opacity, filter, transform',
    transitionDuration: 'var(--speed-quick)',
  },
  suggestion: {
    cursor: 'pointer',
    outlineStyle: 'none',
    backgroundColor: { default: null, ':hover': hover },
    color: { default: null, ':hover': { default: null, '@media (hover: hover)': color.fg } },
    boxShadow: focusRing,
    transitionProperty: 'background-color, color, border-color, box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
  composer: {
    cursor: 'text',
    borderColor: { default: null, ':focus-within': color.focus },
    boxShadow: { default: null, ':focus-within': 'var(--shadow-ring)' },
    transitionProperty: 'border-color, box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
  input: {
    outlineStyle: 'none',
    color: { default: color.fg, '::placeholder': color.fgMuted },
  },
  send: {
    cursor: 'pointer',
    outlineStyle: 'none',
    boxShadow: focusRing,
    transitionProperty: 'background-color, color, transform, box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
  sendDisabled: {
    cursor: 'not-allowed',
  },
});
