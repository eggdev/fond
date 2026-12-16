import * as stylex from '@stylexjs/stylex';

const reduced = '@media (prefers-reduced-motion: reduce)';

const pulse = stylex.keyframes({
  '0%': { opacity: 0.45 },
  '50%': { opacity: 0.85 },
  '100%': { opacity: 0.45 },
});

/** Web-only layout, pointer, focus, and transition rules for heatmap, scatter, and funnel charts. */
export const chartsMatrixWeb = stylex.create({
  svg: {
    display: 'block',
    width: '100%',
    height: 'auto',
    overflow: 'visible',
  },
  layer: {
    pointerEvents: 'none',
  },
  tooltipBox: {
    pointerEvents: 'none',
    boxShadow: 'var(--elevation-raised)',
  },
  interactive: {
    cursor: 'pointer',
    outlineStyle: 'none',
    ':focus-visible': {
      outlineWidth: 2,
      outlineStyle: 'solid',
      outlineColor: 'var(--focus)',
      outlineOffset: 2,
    },
  },
  cell: {
    transformBox: 'fill-box',
    transformOrigin: 'center',
    transitionProperty: 'transform, opacity',
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'ease-out',
    cursor: 'pointer',
  },
  skeletonCell: {
    animationName: { default: pulse, [reduced]: 'none' },
    animationDuration: { default: '1.6s', [reduced]: '0s' },
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
  },
  point: {
    transitionProperty: 'opacity, r',
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'ease-out',
    cursor: 'pointer',
  },
  stage: {
    transitionProperty: 'opacity, filter',
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'ease-out',
    cursor: 'pointer',
  },
  legendRow: {
    cursor: 'pointer',
    transitionProperty: 'background-color, opacity',
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'ease-out',
    ':focus-visible': {
      outlineWidth: 2,
      outlineStyle: 'solid',
      outlineColor: 'var(--focus)',
      outlineOffset: 2,
    },
  },
  swatch: {
    cursor: 'pointer',
    transitionProperty: 'border-color, transform',
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'ease-out',
    ':focus-visible': {
      outlineWidth: 2,
      outlineStyle: 'solid',
      outlineColor: 'var(--focus)',
      outlineOffset: 2,
    },
  },
  tabular: {
    fontVariantNumeric: 'tabular-nums',
  },
  nowrap: {
    whiteSpace: 'nowrap',
  },
});
