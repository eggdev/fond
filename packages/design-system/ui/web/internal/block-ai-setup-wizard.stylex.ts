import { color, shadow } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const motion = '@media (prefers-reduced-motion: reduce)';
const hoverFg = { default: color.fgMuted, '@media (hover: hover)': color.fg } as const;
const wash = 'color-mix(in oklab, var(--bg) 40%, transparent)';

/** Web only: the wash behind the lists, hover, the focus ring and the slide of the progress bars. */
export const blockAiSetupWizardWeb = stylex.create({
  well: { backgroundColor: wash },
  grow: {
    transitionProperty: { default: 'width', [motion]: 'none' },
    transitionDuration: 'var(--speed-slow)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  stepButton: {
    cursor: 'pointer',
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': shadow.ring },
  },
  /** A step already passed: muted until the pointer is over it. */
  stepDone: { color: { default: color.fgMuted, ':hover': hoverFg } },
  stepFuture: { cursor: 'default' },
  model: {
    cursor: 'pointer',
    outlineStyle: 'none',
    backgroundColor: wash,
    boxShadow: { default: null, ':focus-visible': shadow.ring },
    transitionProperty: { default: 'border-color, background-color', [motion]: 'none' },
    transitionDuration: 'var(--speed-quick)',
  },
  tone: {
    cursor: 'pointer',
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': shadow.ring },
    transitionProperty: { default: 'background-color, color', [motion]: 'none' },
    transitionDuration: 'var(--speed-quick)',
  },
  toneOff: { color: { default: color.fgMuted, ':hover': hoverFg } },
  answerBox: {
    backgroundColor: wash,
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': shadow.ring },
  },
  pulse: { animation: { default: 'var(--animate-skeleton)', [motion]: 'none' } },
  tabular: { fontVariantNumeric: 'tabular-nums' },
  nowrap: { whiteSpace: 'nowrap' },
  chip: { transform: 'translateY(-2px)', verticalAlign: 'baseline' },
});
