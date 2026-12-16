import * as stylex from '@stylexjs/stylex';

export const screen = stylex.create({
  root: {
    marginInline: 'auto',
    display: 'flex',
    width: '100%',
    maxWidth: 'var(--container-4xl)',
    flexDirection: 'column',
    gap: 'calc(var(--spacing) * 6)',
    paddingInline: 'calc(var(--spacing) * 4)',
    paddingBlock: 'calc(var(--spacing) * 6)',
  },
});

/** @public */
export const screenNative = {
  root: {
    marginInline: null,
    width: null,
    maxWidth: null,
    gap: null,
    paddingInline: null,
    paddingBlock: null,
    flex: 1,
    backgroundColor: 'var(--bg)',
  },
} as const;
