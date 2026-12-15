const t14 = 'calc(var(--spacing) * 3.5)';
const oneHalf = 'calc(var(--spacing) * 1.5)';
const text = { fontSize: t14, lineHeight: 'calc(var(--spacing) * 5)', fontWeight: '600' } as const;

/**
 * The source sizes each button, and the drawer panel, on its own. These go on the element as style, since
 * the shared button's classes and a class given to it carry the same weight.
 */
export const cartButton = {
  trigger: { paddingInline: 'calc(var(--spacing) * 4)', ...text },
  add: { gap: oneHalf, paddingInline: 'calc(var(--spacing) * 3)', ...text },
  apply: { height: 'calc(var(--spacing) * 9)', paddingInline: 'calc(var(--spacing) * 4)' },
  qty: {
    width: 'calc(var(--spacing) * 8)',
    height: 'calc(var(--spacing) * 8)',
    borderRadius: 'var(--radius-pill)',
  },
  checkout: {
    height: 'calc(var(--spacing) * 10)',
    paddingInline: 'calc(var(--spacing) * 5)',
  },
  panel: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0px',
    padding: '0px',
    backgroundColor: 'var(--surface)',
    width: '100%',
    maxWidth: 'var(--container-sm)',
  },
  sheetTitle: { fontSize: 'var(--text-body)', lineHeight: 'calc(var(--spacing) * 6)' },
  keep: { marginTop: 'calc(var(--spacing) * 1)' },
  input: {
    height: 'calc(var(--spacing) * 9)',
    fontSize: t14,
    lineHeight: 'calc(var(--spacing) * 5)',
  },
} as const;
