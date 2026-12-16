import * as stylex from '@stylexjs/stylex';

/*
 * Web only: how a select's list sizes against its trigger. The native host draws a
 * modal, so none of this reaches `styles/`, whose generator runs every file there.
 */
export const selectList = stylex.create({
  /** The list is at least as wide as the trigger, as the source's viewport is. */
  list: { minWidth: 'var(--anchor-width)' },
  label: { lineHeight: 'calc(var(--spacing) * 5)' },
  line: { marginInline: 'calc(var(--spacing) * -1)' },
});
