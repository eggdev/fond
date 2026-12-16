import * as stylex from '@stylexjs/stylex';

export const spinner = stylex.create({
  root: {
    display: 'inline-flex',
    borderRadius: 'var(--radius-pill)',
    borderStyle: 'solid',
    borderColor: 'var(--line)',
    borderTopColor: 'var(--fg)',
    animation: 'var(--animate-spin)',
  },
  sm: { width: 'calc(var(--spacing) * 4)', height: 'calc(var(--spacing) * 4)', borderWidth: 2 },
  md: { width: 'calc(var(--spacing) * 5)', height: 'calc(var(--spacing) * 5)', borderWidth: 2 },
  lg: { width: 'calc(var(--spacing) * 6)', height: 'calc(var(--spacing) * 6)', borderWidth: 2 },
  xl: { width: 'calc(var(--spacing) * 8)', height: 'calc(var(--spacing) * 8)', borderWidth: 3 },
});
/** @public */
export const spinnerNative = { root: { animation: null } } as const;
