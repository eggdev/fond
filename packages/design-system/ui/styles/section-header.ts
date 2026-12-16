import * as stylex from '@stylexjs/stylex';

export const section = stylex.create({
  root: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 'calc(var(--spacing) * 4)',
  },
  copy: { display: 'flex', flexDirection: 'column', gap: 'calc(var(--spacing) * 1)' },
  sm: {
    color: 'var(--fg)',
    fontSize: 'calc(var(--spacing) * 4.5)',
    lineHeight: 'calc(var(--spacing) * 7)',
    fontWeight: 'var(--font-weight-semibold)',
    fontVariantNumeric: 'tabular-nums',
  },
  md: {
    color: 'var(--fg)',
    fontSize: 'calc(var(--spacing) * 5)',
    lineHeight: 'calc(var(--spacing) * 7)',
    fontWeight: 'var(--font-weight-semibold)',
    fontVariantNumeric: 'tabular-nums',
  },
  lg: {
    color: 'var(--fg)',
    fontSize: 'calc(var(--spacing) * 6)',
    lineHeight: 'calc(var(--spacing) * 8)',
    fontWeight: '700',
    letterSpacing: 'calc(var(--spacing) * -0.15)',
    fontVariantNumeric: 'tabular-nums',
  },
  description: {
    color: 'var(--fg-muted)',
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: 'calc(var(--spacing) * 5)',
    fontVariantNumeric: 'tabular-nums',
  },
  largeDescription: {
    color: 'var(--fg-muted)',
    fontSize: 'calc(var(--spacing) * 4)',
    lineHeight: 'calc(var(--spacing) * 6)',
    fontVariantNumeric: 'tabular-nums',
  },
  action: { flexShrink: 0 },
});

/** @public */
export const sectionNative = {
  sm: { fontVariantNumeric: null },
  md: { fontVariantNumeric: null },
  lg: { fontVariantNumeric: null },
  description: { fontVariantNumeric: null },
  largeDescription: { fontVariantNumeric: null },
} as const;
