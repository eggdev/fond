import * as stylex from '@stylexjs/stylex';

/** Web only: the listing scrolls with the keyboard, so it shows focus. */
export const codeBlockWeb = stylex.create({
  focus: {
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring-offset)' },
  },
});
