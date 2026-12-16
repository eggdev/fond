import * as stylex from '@stylexjs/stylex';

const quick = 'var(--speed-quick)';
const instant = 'var(--speed-instant)';
const ring = 'var(--elevation-focus)';
const calm = {
  default: quick,
  '@media (prefers-reduced-motion: reduce)': instant,
} as const;

/** The web-only side of the chart chrome: focus rings, pointer feel, fades and the screen-reader-only text. */
export const chromeMotion = stylex.create({
  hidden: {
    position: 'absolute',
    width: 1,
    height: 1,
    margin: -1,
    padding: 0,
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
    borderWidth: 0,
  },
  svg: { display: 'block', width: '100%', height: 'auto', overflow: 'visible' },
  frame: {
    outline: 'none',
    borderRadius: 'var(--radius-control)',
    ':focus-visible': { boxShadow: ring },
  },
  hit: { cursor: 'crosshair', touchAction: 'pan-y' },
  cell: {
    outline: 'none',
    cursor: 'default',
    ':focus-visible': { boxShadow: ring },
  },
  row: {
    outline: 'none',
    cursor: 'pointer',
    transitionProperty: 'background-color, opacity',
    transitionDuration: calm,
    transitionTimingFunction: 'ease-out',
    ':focus-visible': { boxShadow: ring },
  },
  button: {
    appearance: 'none',
    borderWidth: 0,
    font: 'inherit',
    textAlign: 'left',
    color: 'inherit',
  },
  dim: {
    transitionProperty: 'opacity',
    transitionDuration: calm,
    transitionTimingFunction: 'ease-out',
  },
  fade: {
    pointerEvents: 'none',
    transitionProperty: 'opacity',
    transitionDuration: calm,
    transitionTimingFunction: 'ease-out',
  },
  shown: { opacity: 1 },
  gone: { opacity: 0 },
});
