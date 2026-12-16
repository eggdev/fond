import * as stylex from '@stylexjs/stylex';

/** Web only: digits of one width, for counts and other numbers that change in place. */
export const tabular = stylex.create({ nums: { fontVariantNumeric: 'tabular-nums' } });
