import * as stylex from '@stylexjs/stylex';

export const swatch = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 'calc(var(--spacing) * 1.5)',
  },
  palette: { display: 'flex', flexWrap: 'wrap', gap: 'calc(var(--spacing) * 3)' },
  swatch: { boxShadow: 'var(--shadow-swatch)' },
  caption: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 'calc(var(--spacing) * 0.5)',
  },
  label: {
    color: 'var(--fg)',
    fontSize: 'calc(var(--spacing) * 3)',
    lineHeight: 'calc(var(--spacing) * 4)',
    fontWeight: 'var(--font-weight-medium)',
  },
  code: {
    color: 'var(--fg-muted)',
    fontSize: 'calc(var(--spacing) * 2.5)',
    lineHeight: 'calc(var(--spacing) * 3.75)',
    fontFamily: 'var(--font-mono)',
  },
  sm: {
    width: 'calc(var(--spacing) * 6)',
    height: 'calc(var(--spacing) * 6)',
    borderRadius: 'calc(var(--spacing) * 2)',
  },
  md: {
    width: 'calc(var(--spacing) * 8)',
    height: 'calc(var(--spacing) * 8)',
    borderRadius: 'calc(var(--spacing) * 2.5)',
  },
  lg: {
    width: 'calc(var(--spacing) * 12)',
    height: 'calc(var(--spacing) * 12)',
    borderRadius: 'calc(var(--spacing) * 3)',
  },
});
