import * as stylex from '@stylexjs/stylex';

const reduced = '@media (prefers-reduced-motion: reduce)';
const hover = '@media (hover: hover)';

/** What only the web draws for the gallery: the container grid, hover, the focus ring and the tinted washes. */
export const blockAgentGalleryWeb = stylex.create({
  container: { containerType: 'inline-size' },
  search: { backgroundColor: 'color-mix(in oklab, var(--bg) 50%, transparent)' },
  /** One column, two from 36rem of card area and three from 56rem. */
  grid: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(1, minmax(0, 1fr))',
      '@container (min-width: 36rem)': 'repeat(2, minmax(0, 1fr))',
      '@container (min-width: 56rem)': 'repeat(3, minmax(0, 1fr))',
    },
  },
  panel: { outlineStyle: 'none' },
  option: {
    cursor: 'pointer',
    backgroundColor: {
      default: null,
      ':hover': { default: null, [hover]: 'color-mix(in oklab, var(--press) 40%, transparent)' },
    },
    boxShadow: { default: null, ':has(:focus-visible)': 'var(--shadow-ring)' },
    transitionProperty: {
      default: 'background-color, border-color, box-shadow',
      [reduced]: 'none',
    },
    transitionDuration: 'var(--speed-quick)',
  },
  optionOn: { borderColor: 'color-mix(in oklab, var(--fg) 70%, transparent)' },
  radio: { borderColor: 'color-mix(in oklab, var(--fg-muted) 60%, transparent)' },
  radioOn: { borderColor: 'var(--accent)' },
  radioDot: {
    opacity: 0,
    transitionProperty: { default: 'opacity', [reduced]: 'none' },
    transitionDuration: 'var(--speed-quick)',
  },
  radioDotOn: { opacity: 1 },
  block: { display: 'block' },
  clip: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  tabular: { fontVariantNumeric: 'tabular-nums' },
});
