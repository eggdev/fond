import { color, shadow } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const motion = '@media (prefers-reduced-motion: reduce)';

/** Web only: the hover and focus of a row, the answer's wash and the pulse of its icon. */
export const blockAiSearchBarWeb = stylex.create({
  row: {
    cursor: 'pointer',
    backgroundColor: {
      default: null,
      ':hover': {
        default: null,
        '@media (hover: hover)': 'color-mix(in oklab, var(--press) 50%, transparent)',
      },
    },
  },
  truncate: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  noShrink: { flexShrink: 0 },
  answer: { backgroundColor: 'color-mix(in oklab, var(--bg) 60%, transparent)' },
  pulse: { animation: { default: 'var(--animate-skeleton)', [motion]: 'none' } },
  nowrap: { whiteSpace: 'nowrap' },
  cite: {
    cursor: 'pointer',
    transform: 'translateY(-1px)',
    outlineStyle: 'none',
    backgroundColor: {
      default: color.bg,
      ':hover': { default: color.bg, '@media (hover: hover)': color.press },
    },
    boxShadow: { default: null, ':focus-visible': shadow.ring },
  },
});
