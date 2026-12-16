import * as stylex from '@stylexjs/stylex';

/** Web only: the count under a field keeps its digits one width, so it does not jitter as it grows. */
export const fieldWeb = stylex.create({ count: { fontVariantNumeric: 'tabular-nums' } });
