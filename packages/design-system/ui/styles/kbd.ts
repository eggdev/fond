import * as stylex from '@stylexjs/stylex';

export const kbd = stylex.create({
  key: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'var(--press)',
    borderColor: 'var(--line)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderRadius: 'calc(var(--spacing) * 1.6)',
    paddingInline: 'calc(var(--spacing) * 1.5)',
    paddingBlock: 'calc(var(--spacing) * 0.5)',
    fontFamily: 'var(--font-mono)',
    boxShadow: 'var(--shadow-key)',
    color: 'var(--fg-muted)',
    fontSize: 'calc(var(--spacing) * 3)',
    lineHeight: 'calc(var(--spacing) * 4)',
    fontWeight: 'var(--font-weight-medium)',
  },
});
