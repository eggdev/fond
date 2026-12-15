import * as stylex from '@stylexjs/stylex';

/** Web only: a long label ends in an ellipsis, and figures use tabular numerals. */
export const aicssDataTableWeb = stylex.create({
  text: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 },
  figures: { fontVariantNumeric: 'tabular-nums' },
});
