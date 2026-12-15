import * as stylex from '@stylexjs/stylex';

/**
 * The web half of inline edit: the pencil shows while the value is hovered or
 * focused, as the source's `group-hover:opacity-100` does. Native has no
 * hover, so its pencil always shows.
 */
export const inlineEditMarker = stylex.defaultMarker();

export const inlineEditWeb = stylex.create({
  pencil: {
    opacity: {
      default: 0,
      '@media (hover: none)': 1,
      [stylex.when.ancestor(':hover')]: 1,
      [stylex.when.ancestor(':focus-visible')]: 1,
    },
    transitionProperty: 'opacity',
    transitionDuration: 'var(--speed-quick)',
  },
  value: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
});
