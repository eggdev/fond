import * as stylex from '@stylexjs/stylex';

/** Web only: the ring around an avatar, resets for the radio buttons and the focus ring of a day or slot. */
export const blockAvailabilityPickerWeb = stylex.create({
  avatarRing: { boxShadow: '0 0 0 calc(var(--spacing) * 0.5) var(--surface)' },
  radio: {
    margin: 0,
    appearance: 'none',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
  },
  group: { outlineStyle: 'none' },
  tabular: { fontVariantNumeric: 'tabular-nums' },
  tight: { letterSpacing: 'var(--tracking-tight)' },
  nowrap: { whiteSpace: 'nowrap' },
  truncate: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  noShrink: { flexShrink: 0 },
});
