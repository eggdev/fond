import { color, shadow } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const motion = '@media (prefers-reduced-motion: reduce)';
const ring = { default: null, ':focus-visible': shadow.ring } as const;
const hover = '@media (hover: hover)';

/** Web only: hover, the focus rings, the lit paragraph and the type of the page. */
export const blockAiSidePanelWeb = stylex.create({
  title: { letterSpacing: '-0.025em' },
  article: {
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': 'inset 0 0 0 0.125rem var(--focus)' },
  },
  para: {
    transitionProperty: { default: 'background-color', [motion]: 'none' },
    transitionDuration: 'var(--speed-drawer)',
  },
  close: {
    cursor: 'pointer',
    outlineStyle: 'none',
    boxShadow: ring,
    backgroundColor: {
      default: color.transparent,
      ':hover': { default: color.transparent, [hover]: color.press },
    },
    color: { default: color.fgMuted, ':hover': { default: color.fgMuted, [hover]: color.fg } },
    transitionProperty: { default: 'background-color, color', [motion]: 'none' },
    transitionDuration: 'var(--speed-quick)',
  },
  suggestion: {
    cursor: { default: 'pointer', ':disabled': 'not-allowed' },
    outlineStyle: 'none',
    boxShadow: ring,
    transitionProperty: { default: 'background-color', [motion]: 'none' },
    transitionDuration: 'var(--speed-quick)',
  },
  suggestionOn: {
    backgroundColor: color.press,
  },
  suggestionIdle: {
    backgroundColor: {
      default: 'color-mix(in oklab, var(--press) 40%, transparent)',
      ':hover': {
        default: 'color-mix(in oklab, var(--press) 40%, transparent)',
        [hover]: color.press,
      },
    },
  },
  contextClear: {
    cursor: 'pointer',
    outlineStyle: 'none',
    boxShadow: ring,
    color: { default: color.fgMuted, ':hover': { default: color.fgMuted, [hover]: color.fg } },
  },
  field: {
    outlineStyle: 'none',
    borderColor: {
      default: color.line,
      ':focus-visible': 'color-mix(in oklab, var(--accent) 60%, transparent)',
    },
    boxShadow: {
      default: null,
      ':focus-visible': '0 0 0 0.125rem color-mix(in oklab, var(--focus) 40%, transparent)',
    },
  },
  send: {
    cursor: { default: 'pointer', ':disabled': 'not-allowed' },
    outlineStyle: 'none',
    boxShadow: ring,
    backgroundColor: {
      default: color.accent,
      ':hover': {
        default: color.accent,
        [hover]: 'color-mix(in oklab, var(--accent) 90%, transparent)',
      },
    },
    transitionProperty: { default: 'background-color', [motion]: 'none' },
    transitionDuration: 'var(--speed-quick)',
  },
  pulse: { animation: { default: 'var(--animate-skeleton)', [motion]: 'none' } },
  noShrink: { flexShrink: 0 },
  nowrap: { whiteSpace: 'nowrap' },
});
