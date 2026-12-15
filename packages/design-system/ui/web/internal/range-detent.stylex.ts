import * as stylex from '@stylexjs/stylex';

/*
 * Web only: the source's detents slider is one `role="slider"` box, so the focus ring
 * goes round the whole box, and a locked one dims and ignores the pointer. The native
 * host has no `:has`, so none of this reaches `styles/`.
 */
export const rangeDetent = stylex.create({
  root: {
    borderRadius: 'calc(var(--spacing) * 1.6)',
    boxShadow: { default: null, ':has(:focus-visible)': 'var(--shadow-ring)' },
  },
  locked: { opacity: 0.5, pointerEvents: 'none' },
  thumb: { boxShadow: 'none' },
  /** The readout is sized by its widest text, which stays unseen, so it does not jump. */
  counter: { display: 'grid', justifyItems: 'start' },
  widest: { gridColumn: 1, gridRow: 1, visibility: 'hidden', whiteSpace: 'pre' },
  value: { gridColumn: 1, gridRow: 1, whiteSpace: 'pre' },
});
