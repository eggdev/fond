import * as stylex from '@stylexjs/stylex';

/** Web only: list and fieldset resets, the two-column scope grid, and the pill and tag colors on hover. */
export const blockApiKeysWeb = stylex.create({
  listReset: { listStyleType: 'none', margin: 0, padding: 0 },
  fieldsetReset: { margin: 0, padding: 0, borderWidth: 0, minWidth: 0 },
  legend: { padding: 0, marginBottom: 'calc(var(--spacing) * 3)' },
  scopeGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    columnGap: 'calc(var(--spacing) * 6)',
    rowGap: 'calc(var(--spacing) * 4)',
  },
  scopeLabel: { cursor: 'pointer' },
  pillWrap: { whiteSpace: 'nowrap' },
  copyHover: {
    backgroundColor: {
      default: null,
      ':hover': { default: null, '@media (hover: hover)': 'var(--press)' },
    },
    color: {
      default: null,
      ':hover': { default: null, '@media (hover: hover)': 'var(--fg)' },
    },
  },
  revokeHover: {
    backgroundColor: {
      default: null,
      ':hover': { default: null, '@media (hover: hover)': 'var(--button-danger-hover)' },
    },
  },
  textRight: { textAlign: 'right' },
});
