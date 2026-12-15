import * as stylex from '@stylexjs/stylex';

const reveal = stylex.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });
const settle = 'cubic-bezier(0.22, 1, 0.36, 1)';

/**
 * Web only: the drop zone's lean and focus ring, the chart plots' SVG layout,
 * their hit areas and the transitions. Each duration scales a speed token, so
 * it is zero under reduced motion; the lean is also switched off by its own
 * media rule, which a token cannot reach.
 */
export const studioKitWeb = stylex.create({
  zone: {
    cursor: 'pointer',
    outlineStyle: 'none',
    transform: {
      default: 'translate(var(--lean-x, 0), var(--lean-y, 0)) scale(var(--lean-scale, 1))',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionProperty: 'border-color, background-color, box-shadow, transform',
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: settle,
    boxShadow: { default: 'none', ':focus-visible': 'var(--shadow-ring)' },
  },
  zoneDisabled: { cursor: 'not-allowed' },
  zoneActive: { boxShadow: '0 0 0 0.375rem color-mix(in oklch, var(--accent) 14%, transparent)' },
  remove: {
    cursor: 'pointer',
    outlineStyle: 'none',
    color: {
      default: 'var(--fg-muted)',
      ':hover': { default: null, '@media (hover: hover)': 'var(--fg)' },
    },
    boxShadow: { default: 'none', ':focus-visible': 'var(--shadow-ring)' },
  },
  listReset: { listStyle: 'none', margin: 0, padding: 0 },
  name: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  tabular: { fontVariantNumeric: 'tabular-nums' },
  nowrap: { whiteSpace: 'nowrap' },
  srOnly: {
    position: 'absolute',
    width: '1px',
    height: '1px',
    margin: '-1px',
    padding: 0,
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
    borderWidth: 0,
  },
  plot: {
    touchAction: 'pan-y',
    outlineStyle: 'none',
    boxShadow: { default: 'none', ':focus-visible': 'var(--shadow-ring)' },
  },
  svg: { display: 'block', width: '100%', height: '100%', overflow: 'visible' },
  hit: { cursor: 'crosshair' },
  pick: { cursor: 'pointer' },
  reveal: {
    animationName: { default: reveal, '@media (prefers-reduced-motion: reduce)': 'none' },
    animationDuration: {
      default: 'var(--speed-slow)',
      '@media (prefers-reduced-motion: reduce)': '0s',
    },
    animationTimingFunction: 'ease-out',
    animationFillMode: 'backwards',
  },
  fade: {
    transitionProperty: 'opacity',
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'ease-out',
  },
  mark: {
    transitionProperty: 'opacity, stroke-width',
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: 'ease-out',
  },
  row: {
    cursor: 'pointer',
    outlineStyle: 'none',
    borderWidth: 0,
    textAlign: 'left',
    font: 'inherit',
    transitionProperty: 'background-color, opacity',
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'ease-out',
    boxShadow: { default: 'none', ':focus-visible': 'var(--shadow-ring)' },
  },
  donutBodyStack: {
    flexDirection: { default: 'column', '@media (min-width: 30rem)': 'row' },
    alignItems: { default: 'stretch', '@media (min-width: 30rem)': 'center' },
  },
  donutRingStack: {
    alignSelf: { default: 'center', '@media (min-width: 30rem)': 'auto' },
  },
});
