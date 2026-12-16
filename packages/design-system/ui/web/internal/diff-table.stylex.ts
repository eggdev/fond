import { color, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const reduce = '@media (prefers-reduced-motion: reduce)';

/** Web only: the table layout, the hover and focus of a row, and the struck text of a removal. */
export const diffTableWeb = stylex.create({
  scroll: { overflowX: 'auto' },
  table: { width: '100%', borderCollapse: 'collapse', textAlign: 'start' },
  row: {
    display: 'table-row',
    cursor: 'pointer',
    outlineStyle: 'none',
    /** A table row grows to this, so a row is a 44px target on a touch screen. */
    height: { default: null, '@media (pointer: coarse)': space[11] },
    backgroundColor: {
      default: null,
      ':hover': { default: null, '@media (hover: hover)': color.hover },
    },
    boxShadow: { default: 'none', ':focus-visible': 'var(--shadow-ring)' },
    transitionProperty: { default: 'background-color', [reduce]: 'none' },
    transitionDuration: 'var(--speed-quick)',
  },
  cell: { display: 'table-cell', overflowWrap: 'anywhere', fontVariantNumeric: 'tabular-nums' },
  struck: { textDecorationLine: 'line-through', textDecorationColor: color.errorFg },
  filter: {
    cursor: 'pointer',
    borderWidth: 0,
    flexShrink: 0,
    outlineStyle: 'none',
    minHeight: { default: space[8], '@media (pointer: coarse)': space[11] },
    boxShadow: { default: 'none', ':focus-visible': 'var(--shadow-ring-offset)' },
  },
});
