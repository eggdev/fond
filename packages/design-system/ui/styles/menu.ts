import * as stylex from '@stylexjs/stylex';

export const menu = stylex.create({
  root: { position: 'relative', display: 'inline-flex' },
  trigger: {
    display: 'inline-flex',
    height: 'var(--spacing-control)',
    alignItems: 'center',
    gap: 'calc(var(--spacing) * 2)',
    borderRadius: 'var(--radius-control)',
    borderStyle: 'solid',
    borderWidth: 1,
    borderColor: 'var(--line)',
    backgroundColor: {
      default: 'var(--surface)',
      ':enabled:hover': { default: null, '@media (hover: hover)': 'var(--hover)' },
      ':enabled:active': 'var(--press)',
      ':disabled': 'var(--disabled)',
    },
    paddingInline: 'calc(var(--spacing) * 4)',
    fontFamily: 'var(--font-sans)',
    fontSize: 'var(--text-label)',
    lineHeight: 'var(--text-label--line-height)',
    fontWeight: 'var(--font-weight-semibold)',
    color: { default: 'var(--fg)', ':disabled': 'var(--disabled-fg)' },
    cursor: { default: null, ':disabled': 'not-allowed' },
    transitionProperty: 'scale, opacity, background-color, border-color',
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': 'var(--elevation-focus)' },
  },
  positioner: { zIndex: '50' },
  popup: {
    marginTop: 'var(--spacing)',
    minWidth: 'calc(var(--spacing) * 44)',
    overflow: 'hidden',
    borderRadius: 'var(--radius-surface)',
    borderStyle: 'solid',
    borderWidth: 1,
    borderColor: 'var(--line)',
    backgroundColor: 'var(--surface-raised)',
    padding: 'var(--spacing)',
    boxShadow: 'var(--elevation-raised)',
  },
  list: { display: 'flex', flexDirection: 'column', gap: 'calc(var(--spacing) * 0.5)' },
  item: {
    display: 'flex',
    minHeight: 'var(--spacing-control)',
    cursor: 'pointer',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 'calc(var(--spacing) * 4)',
    borderRadius: 'var(--radius-control)',
    paddingInline: 'calc(var(--spacing) * 3)',
    fontFamily: 'var(--font-sans)',
    fontSize: 'var(--text-label)',
    lineHeight: 'var(--text-label--line-height)',
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': 'var(--elevation-focus)' },
    backgroundColor: {
      default: null,
      ':hover': { default: null, '@media (hover: hover)': 'var(--hover)' },
    },
  },
  destructive: { color: 'var(--danger)' },
  label: { color: 'var(--fg)' },
  disabled: { color: 'var(--disabled-fg)', backgroundColor: 'transparent', cursor: 'not-allowed' },
  shortcut: {
    fontFamily: 'var(--font-mono)',
    fontSize: 'var(--text-caption)',
    lineHeight: 'var(--text-caption--line-height)',
    color: 'var(--fg-muted)',
  },
});

/**
 * Native sets a disabled trigger's text color itself, since its styles cannot change text by state.
 * @public
 */
export const menuNative = { trigger: { color: 'var(--fg)' } } as const;
